
import prisma from "@/lib/db";
import { AsyncTask } from "@prisma/client";
import { saveImageToFile, generateThumbnail } from "@/lib/image/operations";
import { getStyleContext } from "@/lib/style/composer";
import { redactMetadataPrompt } from "@/lib/ai/generationSanitizer";

interface ItemRefTaskMetadata {
    itemId: string;
    itemName: string;
    description: string;
    category: string;
    imageGenModel?: string;
    [key: string]: unknown;
}

export async function processItemRefTask(task: AsyncTask, metadata: Record<string, unknown>) {
    const {
        itemId,
        itemName,
        description,
        category,
        imageGenModel
    } = metadata as unknown as ItemRefTaskMetadata;

    if (!itemId) {
        throw new Error("Missing itemId for Item Reference generation");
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
                },
            },
        },
    });
    if (!episode) {
        throw new Error("Episode not found for Item Reference generation");
    }

    // Verify item exists
    const item = await prisma.episodeItem.findUnique({ where: { id: itemId } });
    if (!item) {
        console.warn(`Item ${itemId} not found, aborting Ref Image task`);
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: "FAILED", error: "Item not found (deleted)" },
        });
        return { taskId: task.id, status: "FAILED", error: "Item not found", updated: true };
    }

    console.log(`[processItemRefTask] Generating item image for ${itemName}`);

    const { generateItemImage } = await import("@/lib/ai/imageGenerator");
    const result = await generateItemImage(
        itemName,
        description,
        category,
        getStyleContext({
            representationType: episode.representationType,
            stylePreset: episode.stylePreset,
            styleDetail: episode.styleDetail
        }),
        imageGenModel,
        task.episodeId
    );

    // Save image
    const filename = `item_${itemId}_${Date.now()}.png`;
    const savedImageUrl = await saveImageToFile(result.imageData, filename);

    // Generate thumbnail (use 16:9 aspect ratio to match display containers)
    let thumbnailUrl: string | null = null;
    try {
        thumbnailUrl = await generateThumbnail(result.imageData, filename, "public/images", 400, 300);
    } catch (e) {
        console.error("Thumbnail generation failed:", e);
    }

    // Update item with new image
    // Note: We don't auto-confirm items usually, unless requested. 
    // Character logic creates a referenceImage record. Items just have fields on themselves.
    // So we update the item directly. 
    // We set isConfirmed to TRUE if this was a manual generation request? 
    // Actually typically generation = preview, then confirm. But EpisodeItem simple schema puts URL on the item itself.
    // So generating overwrites the current image. 
    // And let's set confirmed to true? Or false and user confirms?
    // User requested "Implement Confirmation for Items". So let's update image but maybe NOT confirm?
    // But `imageUrl` IS the active image.
    // Let's set it and maybe `isConfirmed: false` so user has to click "Confirm"?
    // Or just set it. Let's assume user generation implies intent to use it.
    // But `ItemLibrary` verification plan says "Confirm generated item images".
    // So maybe we set `isConfirmed: false` initially?
    // Existing helper `safeDeleteItemImageFiles` in route logic suggests we manage files.
    // Here we just overwrite URL.

    await prisma.episodeItem.update({
        where: { id: itemId },
        data: {
            imageUrl: savedImageUrl,
            thumbnailUrl,
            isConfirmed: false // User must manually confirm
        },
    });

    // Update Task
    const itemMetadata = redactMetadataPrompt(metadata);
    await prisma.asyncTask.update({
        where: { id: task.id },
        data: {
            status: "SUCCEEDED",
            progress: 100,
            resultUrl: savedImageUrl,
            metadata: JSON.stringify(itemMetadata),
        },
    });

    // Emit Socket Event
    try {
        const { emitTaskComplete } = await import("@/lib/socket");
        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null, // Episode level task
            status: "SUCCEEDED",
            resultUrl: savedImageUrl,
        });
    } catch { /* ignore */ }

    return { taskId: task.id, status: "SUCCEEDED", updated: true, resultUrl: savedImageUrl };
}
