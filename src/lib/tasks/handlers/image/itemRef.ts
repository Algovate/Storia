
import prisma from "@/lib/infra/db";
import type { AsyncTask } from "@prisma/client";
import { loadPublicImageAsBase64 } from "@/lib/image/operations";
import type { ImageGenerationResult } from "@/lib/ai/config";
import { loadStyleReferenceImages, isTaskCancelled, saveImageWithThumbnail, completeImageTask, handleResourceNotFound, loadEpisodeWithSeries, getEpisodeStyleContext } from "./utils";

interface ItemRefTaskMetadata {
    itemId: string;
    itemName: string;
    description: string;
    category: string;
    imageGenModel?: string;
    editInstruction?: string;
    generationType?: "single" | "sheet";
    [key: string]: unknown;
}

export async function processItemRefTask(task: AsyncTask, metadata: Record<string, unknown>) {
    const {
        itemId,
        itemName,
        description,
        category,
        imageGenModel,
        editInstruction,
        generationType
    } = metadata as unknown as ItemRefTaskMetadata;

    if (!itemId) {
        throw new Error("Missing itemId for Item Reference generation");
    }

    const episode = await loadEpisodeWithSeries(
        task.episodeId,
        { imageGenModel: true },
        "Item Reference generation"
    );

    // 1. Verify item exists before expensive operations
    const item = await prisma.episodeItem.findUnique({ where: { id: itemId } });
    if (!item) {
        return await handleResourceNotFound(task.id, "Item", itemId, "processItemRefTask");
    }

    // 2. Check for CANCELLATION before expensive operations
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true };
    }

    const styleContext = getEpisodeStyleContext(episode);

    // 3. Dynamic import to avoid circular deps if any
    const { generateItemImage, editReferenceImage } = await import("@/lib/ai/imageGenerator");

    // 4. Check for CANCELLATION before expensive image generation
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true };
    }

    let result: ImageGenerationResult;

    if (editInstruction) {
        console.log(`[processItemRefTask] Editing item image for ${itemName} with instruction: ${editInstruction}`);

        if (!item.imageUrl) {
            throw new Error("Cannot edit item image: No existing image found");
        }

        // Check cancellation before loading existing image
        if (await isTaskCancelled(task.id)) {
            return { taskId: task.id, status: "CANCELLED", updated: true };
        }

        const sourceImageData = await loadPublicImageAsBase64(item.imageUrl);
        if (!sourceImageData) {
            throw new Error(`Failed to load source image from ${item.imageUrl}. The image file may be missing or inaccessible.`);
        }

        result = await editReferenceImage(
            sourceImageData,
            editInstruction,
            styleContext,
            imageGenModel, // Use override or default edit model internal to function
            task.episodeId
        );
    } else {
        console.log(`[processItemRefTask] Generating item image for ${itemName} (Type: ${generationType || "single"})`);

        // 5. Load episode priority style reference images
        const styleReferenceImageDataArray = await loadStyleReferenceImages(
            episode.styleReferenceImages,
            episode.series?.styleReferenceImages,
            undefined,
            undefined,
            "processItemRefTask"
        );

        result = await generateItemImage(
            itemName,
            description,
            category,
            styleContext,
            imageGenModel,
            task.episodeId,
            { asReferenceSheet: generationType === "sheet" },
            styleReferenceImageDataArray.length > 0 ? styleReferenceImageDataArray : undefined
        );
    }

    // Guard: Item reference generation does not support async image generation
    if (!result.imageData) {
        throw new Error(
            result.taskId
                ? `Async image generation (taskId: ${result.taskId}) is not supported in item reference workflow. Please use a synchronous model.`
                : "Image generation returned no data"
        );
    }

    // 6. Save image
    const { savedImageUrl, thumbnailUrl } = await saveImageWithThumbnail(
        result.imageData,
        itemId,
        "item_",
        "processItemRefTask"
    );

    // 7. Check for CANCELLATION before database updates
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true, resultUrl: savedImageUrl };
    }

    await prisma.episodeItem.update({
        where: { id: itemId },
        data: {
            imageUrl: savedImageUrl,
            thumbnailUrl,
            isConfirmed: false // User must manually confirm
        },
    });

    // 7.5. Save to artifact history (for "抽卡" backtracking)
    try {
        const { ImageArtifactService } = await import("@/lib/episode/services/imageArtifactService");
        const batchId = (metadata.batchId as string | undefined) || undefined;
        const generationIndex = typeof metadata.generationIndex === "number" ? metadata.generationIndex : undefined;

        await ImageArtifactService.saveImageArtifact({
            artifactType: "ITEM_REFERENCE",
            resourceId: itemId,
            resourceType: "item",
            imageUrl: savedImageUrl,
            thumbnailUrl: thumbnailUrl || null,
            prompt: result.prompt || null,
            model: imageGenModel || null,
            metadata: {
                itemName,
                description,
                category,
                generationType: generationType || "single",
                editInstruction: editInstruction || undefined,
            },
            episodeId: task.episodeId,
            seriesId: episode.seriesId || null,
            batchId: batchId || null,
            generationIndex: generationIndex || null,
            setActive: false, // Let user manually select from history
        });
    } catch (error) {
        // Log error but don't fail the task
        console.error("[processItemRefTask] Failed to save artifact history:", error);
    }

    // 8. Check for CANCELLATION before finalizing
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true, resultUrl: savedImageUrl };
    }

    // 9. Complete task
    await completeImageTask(task.id, task.episodeId, savedImageUrl, metadata, null);

    return { taskId: task.id, status: "SUCCEEDED", updated: true, resultUrl: savedImageUrl };
}
