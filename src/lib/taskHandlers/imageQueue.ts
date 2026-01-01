
import prisma from "@/lib/db";
import { AsyncTask, AsyncTaskStatus } from "@prisma/client";
import { generateSceneImage, saveImageToFile, generateThumbnail } from "@/lib/gemini";

/**
 * Handle execution of queued image generation tasks
 */
export async function handleQueuedImageTask(task: AsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;

    // Mark as running if not already
    if (task.status === "PENDING") {
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: "RUNNING", progress: 0 },
        });
    }

    try {
        // Parse metadata to get params
        const metadata = task.metadata ? JSON.parse(task.metadata as string) : {};
        const { sceneId, description, setting, mood, comicMode } = metadata;

        if (!sceneId) {
            throw new Error("Missing sceneId in task metadata");
        }

        console.time(`image-task-${task.id}`);

        // 1. Generate Image
        const result = await generateSceneImage(
            description,
            setting,
            mood,
            comicMode
        );

        // 2. Save File
        const filename = `scene_ref_${sceneId}_${Date.now()}.png`;
        const saveFilePromise = saveImageToFile(result.imageData, filename);
        const thumbnailPromise = generateThumbnail(result.imageData, filename)
            .catch(e => {
                console.error("Thumbnail generation failed:", e);
                return null;
            });

        const [savedImageUrl, generatedThumbnailUrl] = await Promise.all([
            saveFilePromise,
            thumbnailPromise
        ]);

        console.timeEnd(`image-task-${task.id}`);

        // 3. Update Scene
        // We need to fetch the request to know if we should create or update, 
        // but actually we can just upsert or query first.
        const scene = await prisma.scene.findUnique({
            where: { id: sceneId },
            include: { referenceImage: true }
        });

        if (scene) {
            if (scene.referenceImage) {
                await prisma.sceneReferenceImage.update({
                    where: { id: scene.referenceImage.id },
                    data: {
                        imageUrl: savedImageUrl,
                        ...(generatedThumbnailUrl && { thumbnailUrl: generatedThumbnailUrl }),
                        isConfirmed: false
                    },
                });
            } else {
                await prisma.sceneReferenceImage.create({
                    data: {
                        sceneId,
                        imageUrl: savedImageUrl,
                        ...(generatedThumbnailUrl && { thumbnailUrl: generatedThumbnailUrl }),
                        isConfirmed: false
                    },
                });
            }
        }

        // 4. Update Task Status
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "SUCCEEDED",
                progress: 100,
                resultUrl: savedImageUrl,
            },
        });

        // 5. Emit Socket Event (Optional but good practice)
        try {
            const { emitTaskComplete } = await import("@/lib/socket");
            emitTaskComplete({
                taskId: task.id,
                projectId: task.projectId,
                panelId: null, // Scene ref task doesn't have panelId usually
                status: "SUCCEEDED",
                resultUrl: savedImageUrl,
            });
        } catch (e) {
            // Ignore socket errors
        }

        return { taskId: task.id, status: "SUCCEEDED", updated: true };

    } catch (error) {
        console.error(`Image task ${task.id} failed:`, error);

        const errorMessage = error instanceof Error ? error.message : "Image generation failed";

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "FAILED",
                error: errorMessage,
            },
        });

        return { taskId: task.id, status: "FAILED", error: errorMessage, updated: true };
    }
}
