import { emitTaskUpdate } from "@/lib/ws";
import prisma from "@/lib/infra/db";
import { logger } from "@/lib/infra/logger";
import type { AsyncTask } from "@prisma/client";
import type { ScriptResult, ScriptDetailLevel } from "@/types/script";

export interface ParseMetrics {
    seriesContextTime?: number;
    scriptGenerationTime?: number;
    parseStoryTime?: number;
    actionExpansionTime?: number;
    actionExpansionCount?: number;
    actionExpansionFailed?: number;
    startFrameExpansionTime?: number;
    startFrameExpansionCount?: number;
    startFrameExpansionFailed?: number;
    saveToDbTime?: number;
    totalTime?: number;
}

export interface StoryParsingSyncResult {
    story: unknown;
    characters: unknown[];
    sceneCount: number;
    panelCount: number;
    newCharacters: unknown[];
    newScenes: unknown[];
    newItems: unknown[];
    shotTimeline?: {
        panelsWithTimeline: number;
        totalPanels: number;
        totalPhases: number;
        averagePhases: number;
        coverage: number;
    };
    script?: ScriptResult;
}

/**
 * Convert technical API errors to user-friendly Chinese messages
 */
export function getUserFriendlyError(error: unknown): string {
    const errorMessage = error instanceof Error ? error.message : String(error);

    // Gemini API specific errors
    if (errorMessage.includes("location is not supported") || errorMessage.includes("FAILED_PRECONDITION")) {
        return "Gemini API 在当前地区不可用，请检查网络代理设置或联系管理员";
    }
    if (errorMessage.includes("RESOURCE_EXHAUSTED") || errorMessage.includes("quota")) {
        return "API 配额已用尽，请稍后重试或联系管理员";
    }
    if (errorMessage.includes("RATE_LIMIT") || errorMessage.includes("rate limit")) {
        return "请求过于频繁，请稍后重试";
    }
    if (errorMessage.includes("INVALID_API_KEY") || errorMessage.includes("API key")) {
        return "API 密钥无效，请检查配置";
    }
    if (errorMessage.includes("PERMISSION_DENIED")) {
        return "API 权限不足，请检查账户设置";
    }
    if (errorMessage.includes("UNAVAILABLE") || errorMessage.includes("503")) {
        return "AI 服务暂时不可用，请稍后重试";
    }
    if (errorMessage.includes("timeout") || errorMessage.includes("DEADLINE_EXCEEDED")) {
        return "请求超时，请稍后重试";
    }
    if (errorMessage.includes("network") || errorMessage.includes("Failed to fetch")) {
        return "网络连接失败，请检查网络设置";
    }

    // Return original if no match, but clean up common prefixes
    return errorMessage.replace(/^Error:\s*/i, "").slice(0, 200);
}

/**
 * Update task progress with optional message and feedback data
 * 
 * Note: This function is designed to be non-blocking to avoid SQLite lock contention
 * when called from within long-running transactions. Errors are logged but not thrown.
 */
export async function updateProgress(
    task: AsyncTask,
    progress: number,
    message?: string,
    feedbackData?: Record<string, unknown>,
    metrics?: ParseMetrics
) {
    // Build metadata object
    const metadata: Record<string, unknown> = {};
    if (message) {
        metadata.message = message;
    }
    if (feedbackData) {
        Object.assign(metadata, feedbackData);
    }
    // Include metrics if provided
    if (metrics && Object.keys(metrics).length > 0) {
        metadata.metrics = metrics;
    }

    try {
        // Update database with metadata (for CLI polling)
        // Use a separate query to avoid lock contention with active transactions
        const currentTask = await prisma.asyncTask.findUnique({
            where: { id: task.id },
            select: { metadata: true }
        });

        let currentMetadata: Record<string, unknown> = {};
        try {
            if (currentTask?.metadata) {
                const parsed = typeof currentTask.metadata === 'string'
                    ? JSON.parse(currentTask.metadata)
                    : currentTask.metadata;
                if (typeof parsed === 'object' && parsed !== null) {
                    currentMetadata = parsed as Record<string, unknown>;
                }
            }
        } catch {
            // Ignore parse errors
        }

        // Merge new feedback data into existing metadata
        // Preserve existing metrics and merge new ones
        const existingMetrics = currentMetadata.metrics as ParseMetrics | undefined;
        const mergedMetrics = metrics && Object.keys(metrics).length > 0
            ? { ...existingMetrics, ...metrics }
            : existingMetrics;

        const mergedMetadata = {
            ...currentMetadata,
            ...metadata,
            ...(mergedMetrics && { metrics: mergedMetrics })
        };

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                progress,
                status: "RUNNING",
                metadata: JSON.stringify(mergedMetadata)
            }
        });
    } catch (error) {
        // Log but don't throw - progress updates should not block the main transaction
        // SQLite can timeout when another transaction is active, which is expected behavior
        const errorMessage = error instanceof Error ? error.message : String(error);
        if (errorMessage.includes("timeout") || errorMessage.includes("P1008")) {
            // SQLite timeout is expected when called from within a transaction
            logger.debug(`[TaskProgress] Progress update skipped due to database lock (task: ${task.id}, progress: ${progress})`);
        } else {
            // Other errors should be logged as warnings
            logger.warn(`[TaskProgress] Failed to update progress for task ${task.id}:`, error as Error);
        }
        // Continue execution - progress update failure should not break the main flow
    }

    const payload: Parameters<typeof emitTaskUpdate>[0] = {
        taskId: task.id,
        episodeId: task.episodeId,
        status: "RUNNING",
        progress,
        metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
    };

    emitTaskUpdate(payload);
}

/**
 * Wrap a promise with timeout
 */
export function withTimeout<T>(
    promise: Promise<T>,
    timeoutMs: number,
    errorMessage: string
): Promise<T> {
    const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(errorMessage)), timeoutMs)
    );
    return Promise.race([promise, timeoutPromise]);
}
