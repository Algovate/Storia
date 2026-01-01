
import prisma from "@/lib/db";
import { AsyncTask, AsyncTaskStatus } from "@prisma/client";
import { generateSceneImage, saveImageToFile, generateThumbnail, generateEndFrameImage } from "@/lib/gemini";
import { loadImageAsBase64 } from "@/lib/panelGeneration";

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
        const { sceneId, description, setting, mood, comicMode, subType, panelId, startFrameUrl, action, cameraMotion, characterDescription, imageStyle, aspectRatio } = metadata;

        console.time(`image-task-${task.id}`);

        // --- BRANCH: END FRAME GENERATION ---
        if (subType === "END_FRAME") {
            if (!panelId || !startFrameUrl) {
                throw new Error("Missing params for End Frame generation");
            }

            // Load Start Frame
            const startFrameData = await loadImageAsBase64(startFrameUrl);
            if (!startFrameData) throw new Error("Failed to load start frame");

            // Generate
            const result = await generateEndFrameImage(
                startFrameData,
                action || "",
                cameraMotion,
                characterDescription || "",
                comicMode,
                imageStyle,
                aspectRatio
            );

            // Save
            const filename = `end_frame_${panelId}_${Date.now()}.png`;
            const imageUrl = await saveImageToFile(result.imageData, filename);

            // Update Panel
            await prisma.panel.update({
                where: { id: panelId },
                data: { endImageUrl: imageUrl }
            });

            console.timeEnd(`image-task-${task.id}`);

            // Update Task
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: "SUCCEEDED",
                    progress: 100,
                    resultUrl: imageUrl,
                },
            });

            // Emit Socket Event
            try {
                const { emitPanelUpdate } = await import("@/lib/socket");
                emitPanelUpdate({
                    projectId: task.projectId,
                    panelId: panelId,
                    status: "APPROVED", // Or just update data
                    endImageUrl: imageUrl
                } as any);
            } catch (e) { /* ignore */ }

            return { taskId: task.id, status: "SUCCEEDED", updated: true, resultUrl: imageUrl };
        }

        // --- DEFAULT: SCENE GENERATION ---
        if (!sceneId) {
            throw new Error("Missing sceneId in task metadata");
        }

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
