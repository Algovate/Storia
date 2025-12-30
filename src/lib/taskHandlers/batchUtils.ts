import prisma from "@/lib/db";
import { AsyncTaskStatus } from "@prisma/client";
import { emitBatchProgress } from "@/lib/socket";

// Import AsyncTaskType from Prisma client
type AsyncTaskType = "PANEL_GENERATION" | "VIDEO_GENERATION" | "AUDIO_GENERATION" | "IMAGE_GENERATION" | "AI_ANALYSIS" | "BGM_GENERATION" | "SFX_GENERATION" | "VIDEO_STITCH";

/**
 * Generate a unique batch ID for grouping related tasks
 */
export function generateBatchId(): string {
    return `batch-${Date.now()}-${Math.random().toString(36).substring(7)}`;
}

/**
 * Parse task metadata to extract batch information
 */
export function parseBatchMetadata(metadata?: string | null): {
    batchId?: string;
    total?: number;
    [key: string]: unknown;
} {
    if (!metadata) return {};
    try {
        return JSON.parse(metadata) as {
            batchId?: string;
            total?: number;
            [key: string]: unknown;
        };
    } catch {
        return {};
    }
}

/**
 * Update and emit batch progress for a group of tasks
 * 
 * @param projectId - Project ID
 * @param batchId - Batch identifier
 * @param taskType - Type of tasks in the batch
 * @param total - Total number of tasks in the batch (if known)
 * @param progressType - Type of progress ("video" | "audio")
 */
export async function updateBatchProgress(
    projectId: string,
    batchId: string,
    taskType: AsyncTaskType,
    total: number,
    progressType: "video" | "audio"
): Promise<void> {
    // Find all child tasks with this batchId
    const children = await prisma.asyncTask.findMany({
        where: {
            type: taskType,
            panelId: { not: null },
            metadata: { contains: `"batchId":"${batchId}"` },
        },
        select: { status: true },
    });

    const completed = children.filter(
        (t: { status: string }) => t.status === AsyncTaskStatus.SUCCEEDED || t.status === AsyncTaskStatus.FAILED
    ).length;
    const failed = children.filter((t: { status: string }) => t.status === AsyncTaskStatus.FAILED).length;

    // Use provided total if available, otherwise use children count
    const actualTotal = total > 0 ? total : children.length;

    // Emit batch progress
    emitBatchProgress({
        projectId,
        current: completed,
        total: actualTotal,
        type: progressType,
    });
}

