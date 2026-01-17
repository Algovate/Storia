import prisma from "@/lib/infra/db";
import { AsyncTask } from "@prisma/client";
import { generateSceneImage } from "@/lib/ai/imageGenerator";
import { saveImageToFile, generateThumbnail, loadPublicImageAsBase64 } from "@/lib/image/operations";
import { getStyleContext } from "@/lib/style/composer";
import { redactMetadataPrompt } from "@/lib/ai/generationSanitizer";

interface SceneTaskMetadata {
    sceneId: string;
    description: string;
    setting?: string;
    mood?: string;
    imageGenModel?: string;
    aspectRatio?: string;
    [key: string]: unknown;
}

export async function processSceneGenerationTask(task: AsyncTask, metadata: Record<string, unknown>) {
    const { sceneId, description, setting, mood, imageGenModel, aspectRatio } = metadata as unknown as SceneTaskMetadata;

    if (!sceneId) {
        throw new Error("Missing sceneId in task metadata");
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
                    styleReferenceImages: true, // Include series style reference images
                },
            },
        },
    });
    if (!episode) {
        throw new Error("Episode not found for Scene generation");
    }

    // 1. Generate Image
    // Check for CANCELLATION before generation
    const preGenCheck = await prisma.asyncTask.findUnique({ where: { id: task.id }, select: { status: true } });
    if ((preGenCheck?.status as string) === "CANCELLED") return { taskId: task.id, status: "CANCELLED", updated: true };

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

    const result = await generateSceneImage(
        description,
        setting,
        mood,
        getStyleContext({
            representationType: episode.representationType,
            stylePreset: episode.stylePreset,
            styleDetail: episode.styleDetail
        }),
        imageGenModel,
        aspectRatio,
        task.episodeId,
        styleReferenceImageDataArray.length > 0 ? styleReferenceImageDataArray : undefined
    );

    // 2. Save File
    const filename = `scene_ref_${sceneId}_${Date.now()}.png`;
    const saveFilePromise = saveImageToFile(result.imageData, filename);
    // Generate thumbnail with 16:9 aspect ratio to match display containers
    const thumbnailPromise = generateThumbnail(result.imageData, filename, "public/images", 400, 300)
        .catch((e: unknown) => {
            console.error("Thumbnail generation failed:", e);
            return null;
        });

    const [savedImageUrl, generatedThumbnailUrl] = await Promise.all([
        saveFilePromise,
        thumbnailPromise
    ]);

    // 3. Update Scene
    // Verify scene exists first
    const scene = await prisma.scene.findUnique({
        where: { id: sceneId },
        include: { referenceImage: true }
    });

    if (!scene) {
        console.warn(`Scene ${sceneId} not found, aborting Scene Ref task`);
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: "FAILED", error: "Scene not found (deleted)" },
        });
        return { taskId: task.id, status: "FAILED", error: "Scene not found", updated: true };
    }

    // Upsert reference image
    await prisma.sceneReferenceImage.upsert({
        where: { sceneId: sceneId as string },
        update: {
            imageUrl: savedImageUrl,
            ...(generatedThumbnailUrl && { thumbnailUrl: generatedThumbnailUrl }),
            isConfirmed: false
        },
        create: {
            sceneId: sceneId as string,
            imageUrl: savedImageUrl,
            ...(generatedThumbnailUrl && { thumbnailUrl: generatedThumbnailUrl }),
            isConfirmed: false
        },
    });

    // Check for CANCELLATION
    const currentTask = await prisma.asyncTask.findUnique({
        where: { id: task.id },
        select: { status: true }
    });

    if (currentTask?.status === "CANCELLED") {
        return { taskId: task.id, status: "CANCELLED", updated: true, resultUrl: savedImageUrl };
    }

    // 4. Update Task Status
    const sceneMetadata = redactMetadataPrompt(metadata);
    await prisma.asyncTask.update({
        where: { id: task.id },
        data: {
            status: "SUCCEEDED",
            progress: 100,
            resultUrl: savedImageUrl,
            metadata: JSON.stringify(sceneMetadata),
        },
    });

    // 5. Emit Socket Event (Optional but good practice)
    try {
        const { emitTaskComplete } = await import("@/lib/ws");
        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null, // Scene ref task doesn't have panelId usually
            status: "SUCCEEDED",
            resultUrl: savedImageUrl,
        });
    } catch {
        // Ignore socket errors
    }

    return { taskId: task.id, status: "SUCCEEDED", updated: true };
}
