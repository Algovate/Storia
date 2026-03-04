import prisma from "@/lib/infra/db";
import type { SeriesTaskResult } from "@/lib/tasks/types";
import type { SeriesAsyncTask } from "@prisma/client";
import { claimSeriesAsyncTask } from "./seriesTaskClaim";
import { processSeriesCharacterRefTask } from "./image/seriesCharacterRef";

interface SeriesTaskMetadata {
    subType?: "SERIES_CHARACTER_REF";
    [key: string]: unknown;
}

async function failSeriesTask(taskId: string, error: string): Promise<SeriesTaskResult> {
    await prisma.seriesAsyncTask.update({
        where: { id: taskId },
        data: {
            status: "FAILED",
            error,
        },
    });

    return { taskId, status: "FAILED", error, updated: true };
}

export async function handleQueuedSeriesTask(task: SeriesAsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimSeriesAsyncTask(task))) return null;

    try {
        const metadata = (task.metadata ? JSON.parse(task.metadata) : {}) as SeriesTaskMetadata;
        const { subType } = metadata;

        if (subType === "SERIES_CHARACTER_REF") {
            return await processSeriesCharacterRefTask(task, metadata);
        }

        return await failSeriesTask(task.id, `Unsupported series task subtype: ${subType || "unknown"}`);
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Series task failed";
        return await failSeriesTask(task.id, errorMessage);
    }
}
