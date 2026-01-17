import prisma from "@/lib/infra/db";
import { AsyncTask } from "@prisma/client";
import { saveImageToFile, generateThumbnail } from "@/lib/image/operations";
import { getStyleContext } from "@/lib/style/composer";
import { redactMetadataPrompt } from "@/lib/ai/generationSanitizer";

interface CharacterRefTaskMetadata {
    characterId: string;
    characterName: string;
    appearance: string;
    clothing: string;
    colors: string;
    improvementNote?: string;
    styleReferenceImageUrl?: string; // Legacy: single image URL (for backward compatibility)
    styleReferenceImageUrls?: string[]; // New: array of image URLs (supports multiple)
    isMain?: boolean;
    hasExistingRef?: boolean;
    imageGenModel?: string;
    imageEditModel?: string;
    imageType?: string;
    [key: string]: unknown;
}

export async function processCharacterRefTask(task: AsyncTask, metadata: Record<string, unknown>) {
    const {
        characterId,
        characterName,
        appearance,
        clothing,
        colors,
        improvementNote,
        styleReferenceImageUrl,
        isMain,
        hasExistingRef,
        imageGenModel,
        imageEditModel,
        styleReferenceImageUrls: metadataStyleReferenceImageUrls,
        imageType: metadataImageType
    } = metadata as unknown as CharacterRefTaskMetadata;

    if (!characterId) {
        throw new Error("Missing characterId for Character Reference generation");
    }

    const episode = await prisma.episode.findUnique({
        where: { id: task.episodeId || "" },
        include: {
            series: {
                select: {
                    colorPalette: true,
                    lightingStyle: true,
                    textureStyle: true,
                    globalNegativePrompt: true,
                    imageGenModel: true,
                    imageEditModel: true,
                    styleReferenceImages: true, // Include series style reference images
                },
            },
        },
    });
    if (!episode) {
        throw new Error("Episode not found for Character Reference generation");
    }

    // Verify character exists
    const character = await prisma.character.findUnique({ where: { id: characterId as string } });
    if (!character) {
        console.warn(`Character ${characterId} not found, aborting Ref Image task`);
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: "FAILED", error: "Character not found (deleted)" },
        });
        return { taskId: task.id, status: "FAILED", error: "Character not found", updated: true };
    }

    // Load style reference images (support multiple)
    // Priority: 1. From metadata (styleReferenceImageUrls), 2. From series, 3. Legacy single image
    let styleReferenceImageUrls: string[] = [];

    if (metadataStyleReferenceImageUrls && Array.isArray(metadataStyleReferenceImageUrls)) {
        // Use provided array from metadata
        styleReferenceImageUrls = metadataStyleReferenceImageUrls;
    } else if (episode.series?.styleReferenceImages) {
        // Try to load from series
        try {
            const seriesRefImages = JSON.parse(episode.series.styleReferenceImages) as Array<{ imageUrl: string; thumbnailUrl?: string | null }>;
            if (seriesRefImages && seriesRefImages.length > 0) {
                styleReferenceImageUrls = seriesRefImages.map(img => img.imageUrl);
            }
        } catch (e) {
            console.warn("Failed to parse series styleReferenceImages:", e);
        }
    } else if (styleReferenceImageUrl) {
        // Legacy: single image URL (backward compatibility)
        styleReferenceImageUrls = [styleReferenceImageUrl];
    }

    // Load all reference images as base64
    const { loadPublicImageAsBase64 } = await import("@/lib/image/operations");
    const styleReferenceImageDataArray: string[] = [];
    for (const url of styleReferenceImageUrls) {
        const base64Data = await loadPublicImageAsBase64(url);
        if (base64Data) {
            styleReferenceImageDataArray.push(base64Data);
        }
    }

    // Smart routing: use image edit model if improvement note provided and has existing image
    let result;
    if (improvementNote && hasExistingRef) {
        console.log(`[processCharacterRefTask] Using image EDIT model for improvement: "${improvementNote}"`);

        // Load the current (latest) reference image
        const currentImage = await prisma.referenceImage.findFirst({
            where: { characterId: characterId as string },
            orderBy: { createdAt: "desc" }
        });

        if (!currentImage?.imageUrl) {
            throw new Error("Cannot edit: no existing reference image found despite hasExistingRef=true");
        }

        const { loadPublicImageAsBase64 } = await import("@/lib/image/operations");
        const currentImageData = await loadPublicImageAsBase64(currentImage.imageUrl!) as string;

        const { editReferenceImage } = await import("@/lib/ai/imageGenerator");
        result = await editReferenceImage(
            currentImageData,
            improvementNote!, // Safe: checked in if condition
            getStyleContext({
                representationType: episode.representationType,
                stylePreset: episode.stylePreset,
                styleDetail: episode.styleDetail
            }),
            imageEditModel || episode.imageEditModel || episode.series?.imageEditModel || undefined,
            task.episodeId
        );
    } else {
        console.log(`[processCharacterRefTask] Using standard image GENERATION model`);

        // Standard generation flow
        const { generateReferenceImage } = await import("@/lib/ai/imageGenerator");
        result = await generateReferenceImage(
            characterName,
            appearance,
            clothing,
            colors,
            getStyleContext({
                representationType: episode.representationType,
                stylePreset: episode.stylePreset,
                styleDetail: episode.styleDetail
            }),
            styleReferenceImageDataArray.length > 0 ? styleReferenceImageDataArray : undefined, // Pass array of base64 images
            imageGenModel,
            improvementNote, // Still pass it for text-based hint if no existing image
            task.episodeId
        );
    }

    // Save image
    const filename = `ref_${characterId}_${Date.now()}.png`;
    const savedImageUrl = await saveImageToFile(result.imageData, filename);

    // Generate thumbnail (use 16:9 aspect ratio to match display containers)
    let thumbnailUrl: string | null = null;
    try {
        thumbnailUrl = await generateThumbnail(result.imageData, filename, "public/images", 400, 300);
    } catch (e) {
        console.error("Thumbnail generation failed:", e);
    }

    // Create or update reference image
    // Create new reference image
    const imageType = metadataImageType || "sheet";
    await prisma.referenceImage.create({
        data: {
            characterId: characterId as string,
            imageUrl: savedImageUrl,
            ...(thumbnailUrl && { thumbnailUrl }),
            isConfirmed: false,
            imageType
        },
    });

    // Clear panels if regenerating main character
    if (hasExistingRef && isMain) {
        await prisma.panel.updateMany({
            where: { episodeId: task.episodeId, imageUrl: { not: null } },
            data: { imageUrl: null, imageData: null, status: "PENDING" },
        });
    }

    // Update Task
    const characterMetadata = redactMetadataPrompt(metadata);
    await prisma.asyncTask.update({
        where: { id: task.id },
        data: {
            status: "SUCCEEDED",
            progress: 100,
            resultUrl: savedImageUrl,
            metadata: JSON.stringify(characterMetadata),
        },
    });

    // Emit Socket Event
    try {
        const { emitTaskComplete } = await import("@/lib/ws");
        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: "SUCCEEDED",
            resultUrl: savedImageUrl,
        });
    } catch { /* ignore */ }

    return { taskId: task.id, status: "SUCCEEDED", updated: true, resultUrl: savedImageUrl };
}
