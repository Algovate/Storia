import prisma from "@/lib/infra/db";
import type { AsyncTask } from "@prisma/client";
import { generateLocationImage } from "@/lib/ai/imageGenerator";
import { loadStyleReferenceImages, isTaskCancelled, saveImageWithThumbnail, completeImageTask, handleResourceNotFound, loadEpisodeWithSeries, getEpisodeStyleContext } from "./utils";

interface LocationRefTaskMetadata {
    locationId: string;
    locationName: string;
    description: string;
    setting?: string;
    mood?: string;
    imageGenModel?: string;
    aspectRatio?: string;
    [key: string]: unknown;
}

export async function processLocationRefTask(task: AsyncTask, metadata: Record<string, unknown>) {
    const {
        locationId,
        locationName,
        description,
        setting,
        mood,
        imageGenModel,
        aspectRatio
    } = metadata as unknown as LocationRefTaskMetadata;

    if (!locationId) {
        throw new Error("Missing locationId in task metadata");
    }

    const episode = await loadEpisodeWithSeries(task.episodeId, undefined, "Location generation");

    // Verify location exists
    const location = await prisma.episodeLocation.findUnique({
        where: { id: locationId },
    });

    if (!location) {
        return await handleResourceNotFound(task.id, "Location", locationId, "processLocationRefTask");
    }

    // Check for CANCELLATION before generation
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true };
    }

    // Load series style reference images if available
    const styleReferenceImageDataArray = await loadStyleReferenceImages(
        episode.styleReferenceImages,
        episode.series?.styleReferenceImages,
        undefined,
        undefined,
        "processLocationRefTask"
    );

    // 1. Generate Image
    const result = await generateLocationImage(
        locationName,
        description || undefined,
        setting || undefined,
        mood || undefined,
        getEpisodeStyleContext(episode),
        imageGenModel,
        aspectRatio,
        task.episodeId,
        styleReferenceImageDataArray.length > 0 ? styleReferenceImageDataArray : undefined
    );

    // 2. Save File
    if (!result.imageData) {
        throw new Error("Image generation failed: No image data returned");
    }

    const { savedImageUrl, thumbnailUrl: generatedThumbnailUrl } = await saveImageWithThumbnail(
        result.imageData,
        locationId,
        "location_ref_",
        "processLocationRefTask"
    );

    // 3. Update Location
    await prisma.episodeLocation.update({
        where: { id: locationId },
        data: {
            imageUrl: savedImageUrl,
            ...(generatedThumbnailUrl && { thumbnailUrl: generatedThumbnailUrl }),
            isConfirmed: false // User must manually confirm
        },
    });

    // 3.5. Save to artifact history (for "抽卡" backtracking)
    try {
        const { ImageArtifactService } = await import("@/lib/episode/services/imageArtifactService");
        const batchId = (metadata.batchId as string | undefined) || undefined;
        const generationIndex = typeof metadata.generationIndex === "number" ? metadata.generationIndex : undefined;

        await ImageArtifactService.saveImageArtifact({
            artifactType: "LOCATION_REFERENCE",
            resourceId: locationId,
            resourceType: "location",
            imageUrl: savedImageUrl,
            thumbnailUrl: generatedThumbnailUrl || null,
            prompt: result.prompt || null,
            model: imageGenModel || null,
            metadata: {
                locationName,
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
        console.error("[processLocationRefTask] Failed to save artifact history:", error);
    }

    // 4. Check for CANCELLATION before finalizing
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true, resultUrl: savedImageUrl };
    }

    // 5. Complete task
    await completeImageTask(task.id, task.episodeId, savedImageUrl, metadata, null);

    return { taskId: task.id, status: "SUCCEEDED", updated: true };
}
