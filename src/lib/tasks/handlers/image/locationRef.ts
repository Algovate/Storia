import prisma from "@/lib/infra/db";
import type { AsyncTask } from "@prisma/client";
import { generateLocationImage } from "@/lib/ai/imageGenerator";
import { saveImageToFile, generateThumbnail } from "@/lib/image/operations";
import { getStyleContext } from "@/lib/style/composer";
import { redactMetadataPrompt } from "@/lib/ai/generationSanitizer";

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

    const episode = await prisma.episode.findUnique({
        where: { id: task.episodeId || "" },
        include: {
            series: {
                select: {
                    colorPalette: true,
                    lightingStyle: true,
                    textureStyle: true,
                    globalNegativePrompt: true,
                },
            },
        },
    });
    
    if (!episode) {
        throw new Error("Episode not found for Location generation");
    }

    // Verify location exists
    const location = await prisma.episodeLocation.findUnique({
        where: { id: locationId },
    });

    if (!location) {
        console.warn(`Location ${locationId} not found, aborting Location Ref task`);
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: "FAILED", error: "Location not found (deleted)" },
        });
        return { taskId: task.id, status: "FAILED", error: "Location not found", updated: true };
    }

    // Check for CANCELLATION before generation
    const preGenCheck = await prisma.asyncTask.findUnique({ where: { id: task.id }, select: { status: true } });
    if ((preGenCheck?.status as string) === "CANCELLED") {
        return { taskId: task.id, status: "CANCELLED", updated: true };
    }

    // 1. Generate Image
    const result = await generateLocationImage(
        locationName,
        description || undefined,
        setting || undefined,
        mood || undefined,
        getStyleContext({
            representationType: episode.representationType,
            stylePreset: episode.stylePreset,
            styleDetail: episode.styleDetail
        }),
        imageGenModel,
        aspectRatio,
        task.episodeId
    );

    // 2. Save File
    const filename = `location_ref_${locationId}_${Date.now()}.png`;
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

    // 3. Update Location
    await prisma.episodeLocation.update({
        where: { id: locationId },
        data: {
            imageUrl: savedImageUrl,
            ...(generatedThumbnailUrl && { thumbnailUrl: generatedThumbnailUrl }),
            isConfirmed: false // User must manually confirm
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
    const locationMetadata = redactMetadataPrompt(metadata);
    await prisma.asyncTask.update({
        where: { id: task.id },
        data: {
            status: "SUCCEEDED",
            progress: 100,
            resultUrl: savedImageUrl,
            metadata: JSON.stringify(locationMetadata),
        },
    });

    // 5. Emit Socket Event
    try {
        const { emitTaskComplete } = await import("@/lib/ws");
        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null, // Location ref task doesn't have panelId
            status: "SUCCEEDED",
            resultUrl: savedImageUrl,
        });
    } catch {
        // Ignore socket errors
    }

    return { taskId: task.id, status: "SUCCEEDED", updated: true };
}
