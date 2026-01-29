import prisma from "@/lib/infra/db";
import type { AsyncTask } from "@prisma/client";
import { generateSceneImage } from "@/lib/ai/imageGenerator";
import { loadStyleReferenceImages, isTaskCancelled, saveImageWithThumbnail, completeImageTask, handleResourceNotFound, loadEpisodeWithSeries, getEpisodeStyleContext } from "./utils";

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

    const episode = await loadEpisodeWithSeries(task.episodeId, undefined, "Scene generation");

    // 1. Verify scene exists before expensive operations
    const scene = await prisma.scene.findUnique({
        where: { id: sceneId },
        include: { referenceImage: true }
    });

    if (!scene) {
        return await handleResourceNotFound(task.id, "Scene", sceneId, "processSceneGenerationTask");
    }

    // 2. Check for CANCELLATION before expensive operations
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true };
    }

    // Load series style reference images if available
    const styleReferenceImageDataArray = await loadStyleReferenceImages(
        episode.styleReferenceImages,
        episode.series?.styleReferenceImages,
        undefined,
        undefined,
        "processSceneGenerationTask"
    );

    // 3. Generate Image (check cancellation again before expensive operation)
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true };
    }

    const result = await generateSceneImage(
        description,
        setting,
        mood,
        getEpisodeStyleContext(episode),
        imageGenModel,
        aspectRatio,
        task.episodeId,
        styleReferenceImageDataArray.length > 0 ? styleReferenceImageDataArray : undefined
    );

    // 4. Save File
    if (!result.imageData) {
        throw new Error("Image generation failed: No image data returned");
    }

    const { savedImageUrl, thumbnailUrl: generatedThumbnailUrl } = await saveImageWithThumbnail(
        result.imageData,
        sceneId,
        "scene_ref_",
        "processSceneGenerationTask"
    );

    // 5. Update Scene (scene already verified at start)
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

    // 5.5. Save to artifact history (for "抽卡" backtracking)
    try {
        const { ImageArtifactService } = await import("@/lib/episode/services/imageArtifactService");
        const batchId = (metadata.batchId as string | undefined) || undefined;
        const generationIndex = typeof metadata.generationIndex === "number" ? metadata.generationIndex : undefined;

        await ImageArtifactService.saveImageArtifact({
            artifactType: "SCENE_REFERENCE",
            resourceId: sceneId,
            resourceType: "scene",
            imageUrl: savedImageUrl,
            thumbnailUrl: generatedThumbnailUrl || null,
            prompt: result.prompt || null,
            model: imageGenModel || null,
            metadata: {
                description,
                setting: setting || undefined,
                mood: mood || undefined,
            },
            episodeId: task.episodeId,
            seriesId: episode.seriesId || null,
            batchId: batchId || null,
            generationIndex: generationIndex || null,
            setActive: false, // Let user manually select from history
        });
    } catch (error) {
        // Log error but don't fail the task
        console.error("[processSceneGenerationTask] Failed to save artifact history:", error);
    }

    // 6. Check for CANCELLATION before finalizing
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true, resultUrl: savedImageUrl };
    }

    // 7. Complete task
    await completeImageTask(task.id, task.episodeId, savedImageUrl, metadata, null);

    return { taskId: task.id, status: "SUCCEEDED", updated: true };
}
