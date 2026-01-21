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
import { referenceImagesQuery } from "@/lib/infra/queryBuilders";
import { getStyleContext } from "@/lib/style/composer";
import type { RepresentationType } from "@/lib/style/profiles";
import { loadStyleReferenceImages } from "@/lib/tasks/handlers/image/utils";

const confirmReferenceSchema = z.object({
    isConfirmed: z.boolean(),
    imageId: z.string().optional(), // Optional: specify which image to confirm
});

const generateReferenceSchema = z.object({
    regenerate: z.boolean().optional(),
    // Optional: allow passing latest appearance data from frontend
    appearance: z.string().optional(),
    clothing: z.string().optional(),
    colors: z.string().optional(),
    characterName: z.string().optional(),
    improvementNote: z.string().optional(),
    dryRun: z.boolean().optional(),
});


// POST /api/episodes/[id]/characters/[charId]/reference - Generate reference image (async)
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id: episodeId, charId } = await getRouteParams(params);
        const body = await request.json().catch(() => ({})); // Allow empty body for backward compatibility
        const requestData = generateReferenceSchema.parse(body);

        const character = await prisma.character.findFirst({
            where: { id: charId, episodeId },
            include: { referenceImages: referenceImagesQuery() },
        });

        if (!character) {
            return notFoundResponse("Character");
        }

        // Fetch episode with series to get imageGenModel setting and series style reference images
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                series: {
                    select: {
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
                    },
                },
            },
        });

        // Use appearance data from request body if provided (latest from frontend),
        // otherwise fall back to database values (backward compatibility)
        const appearance = requestData.appearance !== undefined ? requestData.appearance : character.appearance;
        const clothing = requestData.clothing !== undefined ? requestData.clothing : character.clothing;
        const colors = requestData.colors !== undefined ? requestData.colors : character.colors;
        const characterName = requestData.characterName !== undefined ? requestData.characterName : character.name;
        const improvementNote = requestData.improvementNote;

        // Find style reference images
        // Priority: 1. Series-level style reference images, 2. Episode-level confirmed character images
        let styleReferenceImageUrls: string[] | undefined;
        let styleRefCharId: string | undefined;

        // 1. First, try to use series-level style reference images
        if (episode?.series?.styleReferenceImages) {
            try {
                const seriesRefImages = JSON.parse(episode.series.styleReferenceImages) as Array<{ imageUrl: string; thumbnailUrl?: string | null }>;
                if (seriesRefImages && seriesRefImages.length > 0) {
                    styleReferenceImageUrls = seriesRefImages.map(img => img.imageUrl);
                }
            } catch (e) {
                console.warn("Failed to parse series styleReferenceImages:", e);
            }
        }

        // 2. If no series reference images, fall back to episode-level logic
        if (!styleReferenceImageUrls || styleReferenceImageUrls.length === 0) {
            const allCharacters = await prisma.character.findMany({
                where: { episodeId },
                include: { referenceImages: referenceImagesQuery() },
            });

            const getConfirmedImage = (c: { referenceImages: Array<{ isConfirmed: boolean; imageUrl?: string | null }> }) =>
                c.referenceImages.find((img) => img.isConfirmed);

            // Try to find Main Character with confirmed image (if this is not main)
            if (!character.isMain) {
                const mainChar = allCharacters.find(c => c.isMain && c.id !== charId);
                if (mainChar) {
                    const img = getConfirmedImage(mainChar);
                    if (img?.imageUrl) {
                        styleReferenceImageUrls = [img.imageUrl];
                        styleRefCharId = mainChar.id;
                    }
                }
            }

            // If no main char ref found, use ANY other confirmed character
            if (!styleReferenceImageUrls || styleReferenceImageUrls.length === 0) {
                const otherChar = allCharacters.find(c => c.id !== charId && getConfirmedImage(c));
                if (otherChar) {
                    const img = getConfirmedImage(otherChar);
                    if (img?.imageUrl) {
                        styleReferenceImageUrls = [img.imageUrl];
                        styleRefCharId = otherChar.id;
                    }
                }
            }
        }

        // --- DRY RUN LOGIC START ---
        if (requestData.dryRun) {
            if (!episode) {
                return notFoundResponse("Episode");
            }

            // 1. Resolve Style Context
            const styleContext = getStyleContext({
                ...episode,
                representationType: episode.representationType as RepresentationType,
                series: episode.series
            });

            // 2. Load style reference images (using the same logic as above)
            const styleReferenceImageDataArray = await loadStyleReferenceImages(
                episode.styleReferenceImages,
                episode.series?.styleReferenceImages,
                styleReferenceImageUrls,
                undefined,
                "character-dry-run"
            );

            // Fix: Prepend Data URI scheme to raw base64 data to prevent 431 Request Header Fields Too Large error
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
                episode.series?.imageGenModel || undefined,
                improvementNote,
                character.referenceImages.length > 0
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
        // This ensures the database is in sync with what we're generating
        if (requestData.appearance !== undefined || requestData.clothing !== undefined || requestData.colors !== undefined || requestData.characterName !== undefined) {
            await prisma.character.update({
                where: { id: charId },
                data: {
                    ...(requestData.appearance !== undefined && { appearance }),
                    ...(requestData.clothing !== undefined && { clothing }),
                    ...(requestData.colors !== undefined && { colors }),
                    ...(requestData.characterName !== undefined && { name: characterName }),
                },
            });
        }

        // Create async task for character reference generation
        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.IMAGE_GENERATION,
                status: "PENDING",
                metadata: JSON.stringify({
                    subType: "CHARACTER_REF",
                    characterId: charId,
                    characterName,
                    appearance,
                    clothing,
                    colors,
                    improvementNote,
                    styleReferenceImageUrls, // Changed to array to support multiple reference images
                    styleRefCharId,
                    isMain: character.isMain,
                    hasExistingRef: character.referenceImages.length > 0,
                    imageGenModel: episode?.series?.imageGenModel || undefined,
                    // Default to generating a SHEET for now as per user request
                    imageType: "sheet"
                }),
            },
        });

        return successResponse({
            taskId: task.id,
            message: "Character reference generation started",
        }, 202);
    } catch (error) {
        return handleApiError(error, "generate reference image");
    }
}

// PATCH /api/episodes/[id]/characters/[charId]/reference - Confirm reference image
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id: episodeId, charId } = await getRouteParams(params);
        const body = await request.json();
        const { isConfirmed, imageId } = confirmReferenceSchema.parse(body);

        const character = await prisma.character.findFirst({
            where: { id: charId, episodeId },
            include: { referenceImages: referenceImagesQuery() },
        });

        if (!character) {
            return notFoundResponse("Character");
        }

        if (!character.referenceImages || character.referenceImages.length === 0) {
            return notFoundResponse("Reference image");
        }

        // Determine which image to confirm
        let targetImage;
        if (imageId) {
            // Use specified imageId
            targetImage = character.referenceImages.find(img => img.id === imageId);
            if (!targetImage) {
                return notFoundResponse("Reference image with specified ID");
            }
        } else {
            // Backward compatibility: confirm the most recent image
            targetImage = character.referenceImages.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
        }

        // If confirming, unconfirm all other images for this character
        if (isConfirmed) {
            await prisma.referenceImage.updateMany({
                where: {
                    characterId: charId,
                    id: { not: targetImage.id },
                },
                data: { isConfirmed: false },
            });
        }

        // Update the target image
        const updatedImage = await prisma.referenceImage.update({
            where: { id: targetImage.id },
            data: { isConfirmed },
        });

        if (isConfirmed) {
            const allCharacters = await prisma.character.findMany({
                where: { episodeId },
                include: { referenceImages: referenceImagesQuery() },
            });

            // Check if ALL characters have AT LEAST ONE confirmed image
            const allConfirmed = allCharacters.every(c =>
                c.referenceImages.some(img => img.isConfirmed)
            );

            if (allConfirmed) {
                await prisma.episode.update({
                    where: { id: episodeId },
                    data: { status: "REF_READY" },
                });
            }
        }

        return successResponse({
            referenceImage: {
                id: updatedImage.id,
                imageUrl: updatedImage.imageUrl,
                thumbnailUrl: updatedImage.thumbnailUrl,
                isConfirmed: updatedImage.isConfirmed,
                imageType: updatedImage.imageType,
            },
            message: isConfirmed ? "Reference image confirmed" : "Confirmation removed",
        });
    } catch (error) {
        return handleApiError(error, "update reference image");
    }
}

// DELETE /api/episodes/[id]/characters/[charId]/reference?imageId=xxx - Delete unconfirmed reference image
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id: episodeId, charId } = await getRouteParams(params);
        const { searchParams } = new URL(request.url);
        const imageId = searchParams.get("imageId");

        if (!imageId) {
            return new Response(JSON.stringify({ error: "imageId is required" }), {
                status: 400,
                headers: { "Content-Type": "application/json" },
            });
        }

        // Find the reference image
        const refImage = await prisma.referenceImage.findFirst({
            where: { id: imageId, characterId: charId },
        });

        if (!refImage) {
            return notFoundResponse("Reference image");
        }

        // Prevent deletion of confirmed images
        if (refImage.isConfirmed) {
            return new Response(
                JSON.stringify({ error: "Cannot delete confirmed reference image" }),
                { status: 400, headers: { "Content-Type": "application/json" } }
            );
        }

        // Delete the image
        await prisma.referenceImage.delete({
            where: { id: imageId },
        });

        return successResponse({
            message: "Reference image deleted successfully",
            imageId,
        });
    } catch (error) {
        return handleApiError(error, "delete reference image");
    }
}
