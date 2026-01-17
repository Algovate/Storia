
import prisma from "@/lib/infra/db";
import { AsyncTask } from "@prisma/client";
import { saveImageToFile, generateThumbnail, loadPublicImageAsBase64 } from "@/lib/image/operations";
import { getStyleContext } from "@/lib/style/composer";
import { redactMetadataPrompt } from "@/lib/ai/generationSanitizer";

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
                    styleReferenceImages: true, // Include series style reference images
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

    const styleContext = getStyleContext({
        representationType: episode.representationType,
        stylePreset: episode.stylePreset,
        styleDetail: episode.styleDetail
    });

    // Dynamic import to avoid circular deps if any
    const { generateItemImage, editReferenceImage } = await import("@/lib/ai/imageGenerator");

    let result: { imageData: string; mimeType: string; prompt?: string };

    if (editInstruction) {
        console.log(`[processItemRefTask] Editing item image for ${itemName} with instruction: ${editInstruction}`);

        if (!item.imageUrl) {
            throw new Error("Cannot edit item image: No existing image found");
        }

        const sourceImageData = await loadPublicImageAsBase64(item.imageUrl);
        if (!sourceImageData) {
            throw new Error(`Failed to load source image from ${item.imageUrl}`);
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

        // Load series style reference images if available
        const styleReferenceImageDataArray: string[] = [];
        if (episode.series?.styleReferenceImages) {
            try {
                const seriesRefImages = JSON.parse(episode.series.styleReferenceImages) as Array<{ imageUrl: string; thumbnailUrl?: string | null }>;
                if (seriesRefImages && seriesRefImages.length > 0) {
                    // Load all reference images as base64
                    for (const img of seriesRefImages) {
                        const base64Data = await loadPublicImageAsBase64(img.imageUrl);
                        if (base64Data) {
                            styleReferenceImageDataArray.push(base64Data);
                        }
                    }
                }
            } catch (e) {
                console.warn("Failed to parse series styleReferenceImages:", e);
            }
        }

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
        const { emitTaskComplete } = await import("@/lib/ws");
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
