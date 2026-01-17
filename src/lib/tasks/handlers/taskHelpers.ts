import prisma from "@/lib/infra/db";
import { AsyncTask } from "@prisma/client";
import { emitTaskComplete, emitTaskUpdate } from "@/lib/ws";

/**
 * Update task progress with database update and WebSocket notification
 */
export async function updateTaskProgress(
    taskId: string,
    episodeId: string,
    progress: number,
    status: "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED" | "CANCELLED" = "RUNNING"
): Promise<void> {
    await prisma.asyncTask.update({
        where: { id: taskId },
        data: { status, progress }
    });

    emitTaskUpdate({
        taskId,
        episodeId,
        status,
        progress
    });
}

/**
 * Mark task as running with initial progress
 */
export async function markTaskRunning(task: AsyncTask, initialProgress: number = 10): Promise<void> {
    await updateTaskProgress(task.id, task.episodeId, initialProgress, "RUNNING");
}

/**
 * Mark task as completed with metadata
 */
export async function markTaskComplete(
    task: AsyncTask,
    metadata?: unknown,
    progress: number = 100
): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updateData: any = {
        status: "SUCCEEDED",
        progress,
    };

    if (metadata) {
        updateData.metadata = JSON.stringify(metadata);
    }

    await prisma.asyncTask.update({
        where: { id: task.id },
        data: updateData
    });

    emitTaskComplete({
        taskId: task.id,
        episodeId: task.episodeId,
        status: "SUCCEEDED",
        progress,
        metadata
    });
}

/**
 * Mark task as failed with error message
 */
export async function markTaskFailed(
    task: AsyncTask,
    error: Error | string
): Promise<{ taskId: string; status: "FAILED"; updated: boolean; error: string }> {
    const errorMessage = error instanceof Error ? error.message : String(error);

    await prisma.asyncTask.update({
        where: { id: task.id },
        data: {
            status: "FAILED",
            error: errorMessage,
        }
    });

    emitTaskComplete({
        taskId: task.id,
        episodeId: task.episodeId,
        status: "FAILED",
        error: errorMessage
    });

    return { taskId: task.id, status: "FAILED", updated: true, error: errorMessage };
}

/**
 * Wrapper for task execution with automatic error handling
 */
export async function executeTask<T extends Record<string, unknown>>(
    task: AsyncTask,
    executor: (task: AsyncTask) => Promise<T>
): Promise<{ taskId: string; status: "SUCCEEDED" | "FAILED"; updated: boolean; result?: T; error?: string }> {
    try {
        const result = await executor(task);
        return { taskId: task.id, status: "SUCCEEDED", updated: true, result };
    } catch (error) {
        console.error(`[Task ${task.type}] Failed for task ${task.id}:`, error);
        return await markTaskFailed(task, error as Error);
    }
}

/**
 * Create incremental progress updater
 * Returns a function that calculates and updates progress based on completed items
 */
export function createProgressUpdater(
    task: AsyncTask,
    totalItems: number,
    startProgress: number = 20,
    endProgress: number = 90
) {
    const progressRange = endProgress - startProgress;

    return async (completedCount: number) => {
        const currentProgress = startProgress + Math.floor((completedCount / totalItems) * progressRange);
        await updateTaskProgress(task.id, task.episodeId, currentProgress);
    };
}

/**
 * Batch process items with progress tracking
 */
export async function batchProcess<TItem, TResult>(
    items: TItem[],
    processor: (item: TItem, index: number) => Promise<TResult>,
    options: {
        task: AsyncTask;
        startProgress?: number;
        endProgress?: number;
        onProgress?: (completed: number, total: number) => void;
    }
): Promise<TResult[]> {
    const { task, startProgress = 20, endProgress = 90, onProgress } = options;
    const updateProgress = createProgressUpdater(task, items.length, startProgress, endProgress);

    const results: TResult[] = [];
    let completed = 0;

    for (let i = 0; i < items.length; i++) {
        const result = await processor(items[i], i);
        results.push(result);
        completed++;

        await updateProgress(completed);
        onProgress?.(completed, items.length);
    }

    return results;
}
