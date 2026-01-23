import prisma from "@/lib/infra/db";
import type { AsyncTask } from "@prisma/client";
import type { ImageGenerationResult } from "@/lib/ai/config";
import { loadStyleReferenceImages, isTaskCancelled, saveImageWithThumbnail, completeImageTask, handleResourceNotFound, loadEpisodeWithSeries, getEpisodeStyleContext } from "./utils";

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

    const episode = await loadEpisodeWithSeries(
        task.episodeId,
        { imageGenModel: true, imageEditModel: true },
        "Character Reference generation"
    );

    // 1. Verify character exists before expensive operations
    const character = await prisma.character.findUnique({ where: { id: characterId as string } });
    if (!character) {
        return await handleResourceNotFound(task.id, "Character", characterId as string, "processCharacterRefTask");
    }

    // 2. Check for CANCELLATION before expensive operations
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true };
    }

    // 3. Load style reference images (support multiple)
    // Priority: 1. From metadata (styleReferenceImageUrls), 2. From series, 3. Legacy single image
    const styleReferenceImageDataArray = await loadStyleReferenceImages(
        episode.styleReferenceImages,
        episode.series?.styleReferenceImages,
        metadataStyleReferenceImageUrls && Array.isArray(metadataStyleReferenceImageUrls) ? metadataStyleReferenceImageUrls : undefined,
        styleReferenceImageUrl,
        "processCharacterRefTask"
    );

    // 4. Check for CANCELLATION before expensive image generation
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true };
    }

    // 5. Smart routing: use image edit model if improvement note provided and has existing image
    let result: ImageGenerationResult;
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

        // Check cancellation before loading existing image
        if (await isTaskCancelled(task.id)) {
            return { taskId: task.id, status: "CANCELLED", updated: true };
        }

        const { loadPublicImageAsBase64 } = await import("@/lib/image/operations");
        if (!currentImage.imageUrl) {
            throw new Error("Cannot edit: reference image URL is missing");
        }
        const currentImageData = await loadPublicImageAsBase64(currentImage.imageUrl);

        if (!currentImageData) {
            throw new Error(`Failed to load existing reference image from ${currentImage.imageUrl}`);
        }

        const { editReferenceImage } = await import("@/lib/ai/imageGenerator");
        // improvementNote is guaranteed to exist due to if condition
        const editNote = improvementNote;
        if (!editNote) {
            throw new Error("Improvement note is required for edit mode");
        }
        result = await editReferenceImage(
            currentImageData,
            editNote,
            getEpisodeStyleContext(episode),
            imageEditModel || (episode as any).imageEditModel || (episode.series as any)?.imageEditModel || undefined,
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
            getEpisodeStyleContext(episode),
            styleReferenceImageDataArray.length > 0 ? styleReferenceImageDataArray : undefined, // Pass array of base64 images
            imageGenModel,
            improvementNote, // Still pass it for text-based hint if no existing image
            task.episodeId
        );
    }

    // 6. Save image
    const { savedImageUrl, thumbnailUrl } = await saveImageWithThumbnail(
        result.imageData,
        characterId,
        "ref_",
        "processCharacterRefTask"
    );

    // 7. Check for CANCELLATION before database updates
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true, resultUrl: savedImageUrl };
    }

    // 8. Create new reference image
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

    // 9. Save to artifact history (for "抽卡" backtracking)
    try {
        const { ImageArtifactService } = await import("@/lib/episode/services/imageArtifactService");
        const batchId = (metadata.batchId as string | undefined) || undefined;
        const generationIndex = typeof metadata.generationIndex === "number" ? metadata.generationIndex : undefined;
        
        await ImageArtifactService.saveImageArtifact({
            artifactType: "CHARACTER_REFERENCE",
            resourceId: characterId as string,
            resourceType: "character",
            imageUrl: savedImageUrl,
            thumbnailUrl: thumbnailUrl || null,
            prompt: result.prompt || null,
            model: imageGenModel || imageEditModel || null,
            metadata: {
                imageType,
                isMain: isMain || false,
                improvementNote: improvementNote || undefined,
            },
            episodeId: task.episodeId,
            seriesId: episode.seriesId || null,
            batchId: batchId || null,
            generationIndex: generationIndex || null,
            setActive: false, // Let user manually select from history
        });
    } catch (error) {
        // Log error but don't fail the task
        console.error("[processCharacterRefTask] Failed to save artifact history:", error);
    }

    // 10. Clear panels if regenerating main character
    if (hasExistingRef && isMain) {
        await prisma.panel.updateMany({
            where: { episodeId: task.episodeId, imageUrl: { not: null } },
            data: { imageUrl: null, imageData: null, status: "PENDING" },
        });
    }

    // 11. Check for CANCELLATION before finalizing
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true, resultUrl: savedImageUrl };
    }

    // 12. Complete task
    await completeImageTask(task.id, task.episodeId, savedImageUrl, metadata, null);

    return { taskId: task.id, status: "SUCCEEDED", updated: true, resultUrl: savedImageUrl };
}
