
import prisma from "@/lib/db";
import { AsyncTask } from "@prisma/client";
import { claimAsyncTask } from "@/lib/taskHandlers/taskClaim";
import { processEndFrameTask } from "./image/endFrame";
import { processCharacterRefTask } from "./image/characterRef";
import { processItemRefTask } from "./image/itemRef";
import { processSceneGenerationTask } from "./image/sceneRef";

/**
 * Handle execution of queued image generation tasks
 */
interface ImageTaskMetadata {
    subType?: 'END_FRAME' | 'CHARACTER_REF' | 'ITEM_REF' | 'SCENE_GENERATION';
    [key: string]: unknown;
}

/**
 * Handle execution of queued image generation tasks
 */
export async function handleQueuedImageTask(task: AsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    // Mark as running if not already
    if (task.status === "PENDING") {
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: "RUNNING", progress: 0 },
        });
    }

    try {
        // Parse metadata to get params
        const metadata = (task.metadata ? JSON.parse(task.metadata as string) : {}) as ImageTaskMetadata;
        const { subType } = metadata;

        console.time(`image-task-${task.id}`);

        let result;

        // Dispatch based on subType
        if (subType === "END_FRAME") {
            result = await processEndFrameTask(task, metadata);
        } else if (subType === "CHARACTER_REF") {
            result = await processCharacterRefTask(task, metadata);
        } else if (subType === "ITEM_REF") {
            result = await processItemRefTask(task, metadata);
        } else {
            // Default: Scene Generation
            result = await processSceneGenerationTask(task, metadata);
        }

        console.timeEnd(`image-task-${task.id}`);
        return result;

    } catch (error) {
        console.error(`Image task ${task.id} failed:`, error);
        console.timeEnd(`image-task-${task.id}`); // Ensure timer ends on error

        const errorMessage = error instanceof Error ? error.message : "Image generation failed";

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "FAILED",
                error: errorMessage,
            },
        });

        try {
            const { emitTaskComplete } = await import("@/lib/socket");
            emitTaskComplete({
                taskId: task.id,
                episodeId: task.episodeId,
                panelId: task.panelId,
                status: "FAILED",
                error: errorMessage,
            });
        } catch {
            // Ignore socket errors
        }

        return { taskId: task.id, status: "FAILED", error: errorMessage, updated: true };
    }
}
