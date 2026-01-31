import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import { AsyncTaskType } from "@prisma/client";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
} from "@/lib/api/utils";
import { getStyleContext } from "@/lib/style/composer";
import type { RepresentationType } from "@/lib/style/profiles";
import { loadStyleReferenceImages } from "@/lib/tasks/handlers/image/utils";

const generateReferenceSchema = z.object({
    // Optional: allow passing latest appearance data from frontend
    appearance: z.string().optional(),
    clothing: z.string().optional(),
    colors: z.string().optional(),
    characterName: z.string().optional(),
    improvementNote: z.string().optional(),
    dryRun: z.boolean().optional(),
});

// POST /api/series/[id]/characters/[characterId]/reference - Generate reference image (async)
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; characterId: string }> }
) {
    try {
        const { id: seriesId, characterId } = await getRouteParams(params);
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
        // otherwise fall back to database values
        const appearance = requestData.appearance !== undefined ? requestData.appearance : character.appearance || "";
        const clothing = requestData.clothing !== undefined ? requestData.clothing : character.clothing || "";
        const colors = requestData.colors !== undefined ? requestData.colors : character.colors || "";
        const characterName = requestData.characterName !== undefined ? requestData.characterName : character.name;
        const improvementNote = requestData.improvementNote;

        // Parse Series Style Reference Images
        let styleReferenceImageUrls: string[] | undefined;
        if (series.styleReferenceImages) {
            try {
                let seriesRefImages: Array<{ imageUrl: string; thumbnailUrl?: string | null }> | null = null;
                if (typeof series.styleReferenceImages === 'string') {
                    seriesRefImages = JSON.parse(series.styleReferenceImages);
                } else if (Array.isArray(series.styleReferenceImages)) {
                    seriesRefImages = series.styleReferenceImages as any;
                }

                if (seriesRefImages && seriesRefImages.length > 0) {
                    styleReferenceImageUrls = seriesRefImages.map(img => img.imageUrl);
                }
            } catch (e) {
                console.warn("Failed to parse series styleReferenceImages:", e);
            }
        }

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
                series.styleReferenceImages as any,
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

        // If appearance data was provided in request, update the character in database first
        if (requestData.appearance !== undefined || requestData.clothing !== undefined || requestData.colors !== undefined || requestData.characterName !== undefined) {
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

        // Create async task
        /* 
        // TEMPORARILY DISABLED: AsyncTask schema does not support seriesId directly yet.
        // Needs migration to add seriesId to AsyncTask or usage of a different task structure.
        const task = await prisma.asyncTask.create({
            data: {
                seriesId,
                type: AsyncTaskType.IMAGE_GENERATION,
                status: "PENDING",
                metadata: JSON.stringify({
                    subType: "SERIES_CHARACTER_REF", // New subtype for series character
                    characterId: characterId,
                    characterName,
                    appearance,
                    clothing,
                    colors,
                    improvementNote,
                    styleReferenceImageUrls,
                    imageGenModel: series.imageGenModel || undefined,
                    imageType: "three_view" // Defaulting to three view for series char baseline
                }),
            },
        });

        return successResponse({
            taskId: task.id,
            message: "Series character reference generation started",
        }, 202);
        */

        return handleApiError(new Error("Real generation for Series Character is not yet supported. Please use Dry Run."), "generate series character reference");

    } catch (error) {
        return handleApiError(error, "generate series character reference");
    }
}
