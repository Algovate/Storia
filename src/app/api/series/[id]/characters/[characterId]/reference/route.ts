import type { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import { AsyncTaskType } from "@prisma/client";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
} from "@/lib/api/utils";
import { requireSeriesOwnership } from "@/lib/auth/utils";
import { getStyleContext } from "@/lib/style/composer";
import type { RepresentationType } from "@/lib/style/profiles";
import {
    extractStyleReferenceImageUrls,
    loadStyleReferenceImages,
    normalizeImageGenerationModel,
    toStyleReferenceImagesJson,
} from "@/lib/tasks/handlers/image/utils";

const generateReferenceSchema = z.object({
    // Optional: allow passing latest appearance data from frontend
    appearance: z.string().optional(),
    clothing: z.string().optional(),
    colors: z.string().optional(),
    characterName: z.string().optional(),
    improvementNote: z.string().optional(),
    dryRun: z.boolean().optional(),
    formId: z.string().optional(),
});

// POST /api/series/[id]/characters/[characterId]/reference - Generate reference image (async)
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; characterId: string }> }
) {
    try {
        const { id: seriesId, characterId } = await getRouteParams(params);
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof Response) return authResult;
        const body = await request.json().catch(() => ({}));
        const requestData = generateReferenceSchema.parse(body);

        const character = await prisma.seriesCharacter.findFirst({
            where: { id: characterId, seriesId },
        });

        if (!character) {
            return notFoundResponse("Series Character");
        }

        // Fetch series to get global style settings
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
            select: {
                id: true,
                styleReferenceImages: true,
                imageGenModel: true,
                // referenceImageGenModel: true,  // <-- Removed due to type mismatch
                colorPalette: true,
                lightingStyle: true,
                textureStyle: true,
                globalNegativePrompt: true,
                styleLocks: true,
                stylePreset: true,
                styleDetail: true,
                cinematicStyle: true,
                toneGuideline: true,
                representationType: true,
            },
        });

        if (!series) {
            return notFoundResponse("Series");
        }

        // Use appearance data from request body if provided (latest from frontend),
        // otherwise fall back to form-specific values (if formId given) or character values
        let resolvedAppearance = requestData.appearance !== undefined ? requestData.appearance : character.appearance || "";
        let resolvedClothing = requestData.clothing !== undefined ? requestData.clothing : character.clothing || "";
        let resolvedColors = requestData.colors !== undefined ? requestData.colors : character.colors || "";
        const resolvedCharacterName = requestData.characterName !== undefined ? requestData.characterName : character.name;
        let resolvedFormName: string | undefined;

        // If formId specified without explicit appearance/clothing, load from the form
        if (requestData.formId && (requestData.appearance === undefined || requestData.clothing === undefined || requestData.colors === undefined)) {
            const targetForm = await prisma.seriesCharacterForm.findFirst({
                where: { id: requestData.formId, characterId: characterId },
            });
            if (targetForm) {
                if (requestData.appearance === undefined) resolvedAppearance = targetForm.appearance;
                if (requestData.clothing === undefined) resolvedClothing = targetForm.clothing;
                if (requestData.colors === undefined) resolvedColors = targetForm.colors;
                resolvedFormName = targetForm.name;
            }
        }

        const appearance = resolvedAppearance;
        const clothing = resolvedClothing;
        const colors = resolvedColors;
        const characterName = resolvedCharacterName;
        const formName = resolvedFormName;
        const improvementNote = requestData.improvementNote;

        // Model selection priority: referenceImageGenModel > imageGenModel > default
        // This allows using specialized models for reference images separate from panel generation
        const imageGenModel = normalizeImageGenerationModel(
            // series.referenceImageGenModel || // 1st priority: dedicated reference model (removed)
            series.imageGenModel || null, // 2nd priority: general image model (fallback to system default)
            "series-character-reference-api",
            seriesId
        );

        // Parse Series Style Reference Images
        const styleReferenceImageUrls = extractStyleReferenceImageUrls(
            series.styleReferenceImages,
            `series-character-reference-api:${seriesId}`
        );
        const seriesStyleReferenceImages = toStyleReferenceImagesJson(series.styleReferenceImages);

        // --- DRY RUN LOGIC START ---
        if (requestData.dryRun) {
            // 1. Resolve Style Context
            const styleContext = getStyleContext({
                series: series,
                // Mocking an episode context using series defaults
                representationType: series.representationType as RepresentationType,
            });

            // 2. Load style reference images
            const styleReferenceImageDataArray = await loadStyleReferenceImages(
                null, // No episode refs
                seriesStyleReferenceImages,
                styleReferenceImageUrls, // These are effectively the same source here
                undefined,
                "character-dry-run"
            );

            // Fix Data URI scheme
            const processedStyleReferenceImages = styleReferenceImageDataArray.map(img =>
                img.startsWith("data:") ? img : `data:image/png;base64,${img}`
            );

            // 3. Prepare generation context
            const { prepareCharacterGenerationContext } = await import("@/lib/ai/imageGenerator");
            const context = await prepareCharacterGenerationContext(
                characterName,
                appearance,
                clothing,
                colors,
                styleContext,
                processedStyleReferenceImages.length > 0 ? processedStyleReferenceImages : undefined,
                series.imageGenModel || undefined,
                improvementNote
            );

            return successResponse({
                dryRun: true,
                prompt: context.prompt,
                referenceImages: context.referenceImages,
                inputs: context.inputs,
            });
        }
        // --- DRY RUN LOGIC END ---

        // If appearance data was provided in request, update the character or FORM in database first
        if (requestData.appearance !== undefined || requestData.clothing !== undefined || requestData.colors !== undefined || requestData.characterName !== undefined) {

            if (requestData.formId) {
                // Update specific FORM
                const form = await prisma.seriesCharacterForm.findFirst({
                    where: { id: requestData.formId, characterId: characterId }
                });

                if (form) {
                    await prisma.seriesCharacterForm.update({
                        where: { id: requestData.formId },
                        data: {
                            ...(requestData.appearance !== undefined && { appearance }),
                            ...(requestData.clothing !== undefined && { clothing }),
                            ...(requestData.colors !== undefined && { colors }),
                        }
                    });
                }
            } else {
                // Legacy: Update main CHARACTER
                await prisma.seriesCharacter.update({
                    where: { id: characterId },
                    data: {
                        ...(requestData.appearance !== undefined && { appearance }),
                        ...(requestData.clothing !== undefined && { clothing }),
                        ...(requestData.colors !== undefined && { colors }),
                        ...(requestData.characterName !== undefined && { name: characterName }),
                    },
                });
            }
        }

        const task = await prisma.seriesAsyncTask.create({
            data: {
                seriesId,
                type: AsyncTaskType.IMAGE_GENERATION,
                status: "PENDING",
                metadata: JSON.stringify({
                    subType: "SERIES_CHARACTER_REF",
                    seriesId,
                    characterId,
                    characterName,
                    appearance,
                    clothing,
                    colors,
                    improvementNote,
                    styleReferenceImageUrls,
                    imageGenModel: imageGenModel || undefined,
                    formId: requestData.formId,
                    formName,
                }),
            },
        });

        return successResponse(
            {
                data: {
                    taskId: task.id,
                },
                message: "Series character reference generation queued",
            },
            202
        );

    } catch (error) {
        return handleApiError(error, "generate series character reference");
    }
}
