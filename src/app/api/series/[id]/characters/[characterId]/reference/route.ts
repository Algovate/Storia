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
    formId: z.string().optional(),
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
        // otherwise fall back to database values
        const appearance = requestData.appearance !== undefined ? requestData.appearance : character.appearance || "";
        const clothing = requestData.clothing !== undefined ? requestData.clothing : character.clothing || "";
        const colors = requestData.colors !== undefined ? requestData.colors : character.colors || "";
        const characterName = requestData.characterName !== undefined ? requestData.characterName : character.name;
        const improvementNote = requestData.improvementNote;

        // Model selection priority: referenceImageGenModel > imageGenModel > default
        // This allows using specialized models for reference images separate from panel generation
        let imageGenModel: string | null =
            // series.referenceImageGenModel ||  // 1st priority: dedicated reference model (removed)
            series.imageGenModel ||            // 2nd priority: general image model
            null;                              // 3rd priority: system default

        // Validate model (avoid using text/TTS models for image generation)
        if (imageGenModel) {
            // Check if it's a valid image model (not a text/TTS model)
            if (imageGenModel.includes('tts') || imageGenModel.includes('text') || imageGenModel.includes('flash-preview')) {
                console.warn(`[Series Character Reference] Invalid image model "${imageGenModel}" for series ${seriesId}, using default`);
                imageGenModel = null; // Will trigger default selection
            }
        }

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

        // Direct generation approach (without AsyncTask)
        // 1. Resolve Style Context
        const styleContext = getStyleContext({
            series: series,
            representationType: series.representationType as RepresentationType,
        });

        // 2. Load style reference images
        const styleReferenceImageDataArray = await loadStyleReferenceImages(
            null, // No episode refs
            series.styleReferenceImages as any,
            styleReferenceImageUrls,
            undefined,
            "series-character-reference"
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
            imageGenModel || undefined,
            improvementNote
        );

        // 4. Generate the image directly using the exported function
        const { generateReferenceImage } = await import("@/lib/ai/imageGenerator");
        const { saveImageToFile, generateThumbnail, loadPublicImageAsBase64 } = await import("@/lib/image/operations");

        // --- STEP 1: Generate Face Sheet ---
        console.log("[Series Gen] Step 1: Generating Face Sheet");
        const faceResult = await generateReferenceImage(
            characterName,
            appearance,
            clothing,
            colors,
            styleContext,
            processedStyleReferenceImages.length > 0 ? processedStyleReferenceImages : undefined,
            imageGenModel || undefined,
            improvementNote,
            undefined, // No episodeId
            {
                outputInstruction: "Create a detailed face close-up character reference sheet. Focus on facial features and expression. Front view portrait. High quality."
            }
        );

        if (!faceResult.imageData) {
            throw new Error("Face sheet generation failed - no image data returned");
        }

        // Save Face Sheet
        const faceTimestamp = Date.now();
        const faceFilename = `series_${seriesId}_char_${characterId}_face_${faceTimestamp}.png`;
        const faceImageUrl = await saveImageToFile(faceResult.imageData, faceFilename, "public/images/characters");

        // --- STEP 2: Generate Three-View Sheet (using Face as reference) ---
        console.log("[Series Gen] Step 2: Generating Three-View Sheet");

        // Prepare Face Sheet as base64 reference (append data uri prefix if needed, though gen result is usually base64 raw)
        // generateReferenceImage returns raw base64 usually? Or data uri?
        // Checking usage in line 217: it explicitly adds prefix. So result might be raw.
        // But generateReferenceImage returns { imageData: string (base64) }.
        // We need to pass it to next step.
        const faceRefImage = `data:image/png;base64,${faceResult.imageData}`;

        const threeViewResult = await generateReferenceImage(
            characterName,
            appearance,
            clothing,
            colors,
            styleContext,
            [faceRefImage], // Use Face Sheet as primary reference
            imageGenModel || undefined,
            improvementNote,
            undefined,
            {
                referenceType: "character",
                outputInstruction: "Create a professional character design sheet including three views: Front view, Side view, and Back view. Full body character reference. Maintain character consistency with the reference image."
            }
        );

        if (!threeViewResult.imageData) {
            throw new Error("Three-view generation failed - no image data returned");
        }

        // Save Three View
        const tvTimestamp = Date.now();
        const tvFilename = `series_${seriesId}_char_${characterId}_3view_${tvTimestamp}.png`;
        const threeViewImageUrl = await saveImageToFile(threeViewResult.imageData, tvFilename, "public/images/characters");

        // Generate Thumbnail for Three View (it's the main view)
        const threeViewThumbnailUrl = await generateThumbnail(
            threeViewResult.imageData,
            tvFilename,
            "public/images/characters",
            400,
            300
        );

        // 6. Update character or form with the generated reference images

        let targetFormId = requestData.formId;

        if (targetFormId) {
            // Update specific form
            const form = await prisma.seriesCharacterForm.findFirst({
                where: { id: targetFormId, characterId: characterId }
            });

            if (form) {
                await prisma.seriesCharacterForm.update({
                    where: { id: form.id },
                    data: {
                        threeViewImageUrl: threeViewImageUrl,
                        faceSheetImageUrl: faceImageUrl, // Save Face Sheet too
                        // Also update appearance data if provided
                        ...(requestData.appearance !== undefined && { appearance }),
                        ...(requestData.clothing !== undefined && { clothing }),
                        ...(requestData.colors !== undefined && { colors }),
                    }
                });
            } else {
                console.warn(`Form ${targetFormId} not found, falling back to default logic`);
                targetFormId = undefined; // Fallback
            }
        }

        if (!targetFormId) {
            // Default Logic: Find or create default form
            let defaultForm = await prisma.seriesCharacterForm.findFirst({
                where: {
                    characterId: characterId,
                    isDefault: true
                }
            });

            if (!defaultForm) {
                // Create default form if it doesn't exist
                defaultForm = await prisma.seriesCharacterForm.create({
                    data: {
                        characterId: characterId,
                        name: "默认形态",
                        description: "默认外观",
                        appearance,
                        clothing,
                        colors,
                        personality: character.personality ?? null,
                        isDefault: true,
                        threeViewImageUrl: threeViewImageUrl,
                        faceSheetImageUrl: faceImageUrl,
                        order: 0
                    }
                });

                // Update character's defaultFormId if not set
                await prisma.seriesCharacter.update({
                    where: { id: characterId },
                    data: { defaultFormId: defaultForm.id }
                });
            } else {
                // Update existing default form with new reference image
                await prisma.seriesCharacterForm.update({
                    where: { id: defaultForm.id },
                    data: {
                        threeViewImageUrl: threeViewImageUrl,
                        faceSheetImageUrl: faceImageUrl,
                        // Also update appearance data if provided
                        ...(requestData.appearance !== undefined && { appearance }),
                        ...(requestData.clothing !== undefined && { clothing }),
                        ...(requestData.colors !== undefined && { colors }),
                    }
                });
            }
            targetFormId = defaultForm.id;
        }

        return successResponse({
            imageUrl: threeViewImageUrl, // Backward compatibility
            thumbnailUrl: threeViewThumbnailUrl,
            formId: targetFormId,
            images: {
                three_view: threeViewImageUrl,
                sheet: faceImageUrl
            },
            message: "Series character reference generated successfully (Two-Step)",
        });

    } catch (error) {
        return handleApiError(error, "generate series character reference");
    }
}
