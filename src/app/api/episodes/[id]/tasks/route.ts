import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getEpisodeId, handleApiError, successResponse, badRequestResponse } from "@/lib/apiUtils";
import { handleAudioTaskExecution, handleQueuedVideoTask, handleSunoTaskPoll, handleVideoTaskPoll } from "@/lib/taskHandlers";
import { AsyncTaskType, AsyncTaskStatus } from "@prisma/client";

export const dynamic = 'force-dynamic';

// Define task types for stats filtering
interface TaskWithPanel {
    id: string;
    status: string;
    type: string;
    panelId: string | null;
    externalId: string | null;
    model: string | null;
    resultUrl: string | null;
    error: string | null;
    createdAt: Date;
    panel?: {
        id: string;
        order: number;
        action: string;
    } | null;
}

/**
 * GET /api/episodes/:id/tasks
 * Get all async tasks for a episode, optionally filtered by status or type
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const episodeId = await getEpisodeId(params);
        const { searchParams } = new URL(req.url);
        const status = searchParams.get("status");
        const type = searchParams.get("type");
        const panelId = searchParams.get("panelId");

        // Build where clause
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const where: any = { episodeId };
        if (status) where.status = status;
        if (type) where.type = type;
        if (panelId) where.panelId = panelId;

        const tasks: TaskWithPanel[] = await prisma.asyncTask.findMany({
            where,
            orderBy: { createdAt: "desc" },
            include: {
                panel: {
                    select: {
                        id: true,
                        order: true,
                        action: true,
                    },
                },
            },
        });

        // Summary stats
        const stats = {
            total: tasks.length,
            pending: tasks.filter((t) => t.status === "PENDING").length,
            running: tasks.filter((t) => t.status === "RUNNING").length,
            succeeded: tasks.filter((t) => t.status === "SUCCEEDED").length,
            failed: tasks.filter((t) => t.status === "FAILED").length,
        };

        return successResponse({ tasks, stats });
    } catch (error) {
        return handleApiError(error, "fetch tasks");
    }
}

/**
 * POST /api/episodes/:id/tasks
 * Poll external APIs for task status updates and update database
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const episodeId = await getEpisodeId(params);

        let updatedCount = 0;
        const results: Array<{ taskId: string; status: string; error?: string }> = [];
        const now = Date.now();

        // Helper for stale cutoffs
        const getStaleCutoff = (minutes: number) => new Date(now - minutes * 60 * 1000);

        // Helper to record results (hoisted for scope availability)
        const recordResult = (result?: { taskId: string; status: string; error?: string; updated?: boolean } | null) => {
            if (!result) return;
            updatedCount += result.updated ? 1 : 0;
            results.push(result);
        };

        // Helper to process tasks (hoisted for scope availability)
        const processTasks = async <T>(
            tasks: T[],
            handler: (task: T) => Promise<{ taskId: string; status: string; error?: string; updated?: boolean } | null>
        ) => {
            for (const task of tasks) {
                const result = await handler(task);
                recordResult(result);
            }
        };

        // Task Configuration Registry
        interface TaskConfig {
            type: AsyncTaskType | AsyncTaskType[];
            handlerPath?: string; // Optional if providing adapter
            handlerName?: string; // Optional if providing adapter
            staleCutoff?: Date;
            take?: number;
            orderBy?: any; // For queued tasks
            adapter?: (task: any) => Promise<{ taskId: string; status: string; updated?: boolean; error?: string } | null>;
            customHandler?: (tasks: any[]) => Promise<void>; // For special handling loops
        }

        const taskConfigs: TaskConfig[] = [
            // --- Internal Async Processing ---
            {
                type: "AI_ANALYSIS",
                handlerPath: "@/lib/taskHandlers/aiAnalysis",
                handlerName: "handleAIAnalysisTask",
            },
            {
                type: "STORY_GENERATION",
                handlerPath: "@/lib/taskHandlers/story",
                handlerName: "handleStoryGenerationTask",
                staleCutoff: getStaleCutoff(10),
            },
            {
                type: "STORY_PARSING",
                handlerPath: "@/lib/taskHandlers/story",
                handlerName: "handleStoryParsingTask",
                staleCutoff: getStaleCutoff(10),
            },
            {
                type: AsyncTaskType.THUMBNAIL_GENERATION,
                handlerPath: "@/lib/taskHandlers/thumbnail",
                handlerName: "handleThumbnailTask",
                staleCutoff: getStaleCutoff(5),
                take: 2,
            },
            {
                type: AsyncTaskType.EXPORT_GENERATION,
                handlerPath: "@/lib/taskHandlers/export",
                handlerName: "handleExportTask",
                staleCutoff: getStaleCutoff(15),
                take: 1,
            },
            {
                type: AsyncTaskType.ACTION_SEMANTIC,
                handlerPath: "@/lib/taskHandlers/actionSemantic",
                handlerName: "handleActionSemanticTask",
                staleCutoff: getStaleCutoff(5),
                take: 3,
            },
            {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                type: "EXPAND_ACTION" as any,
                staleCutoff: getStaleCutoff(5),
                take: 3,
                adapter: async (task: any) => {
                    const { processExpandActionTask } = await import("@/lib/taskHandlers/expandActionQueue");
                    try {
                        await processExpandActionTask(task.id);
                        return { taskId: task.id, status: "COMPLETED", updated: true, error: undefined };
                    } catch (error) {
                        const message = error instanceof Error ? error.message : "Expand action failed";
                        return { taskId: task.id, status: "FAILED", updated: true, error: message };
                    }
                }
            },
            {
                type: [AsyncTaskType.SFX_SYNC, AsyncTaskType.SFX_CLEAN],
                staleCutoff: getStaleCutoff(20),
                take: 1,
                customHandler: async (tasks) => {
                    const { handleSfxSyncTask, handleSfxCleanTask } = await import("@/lib/taskHandlers/sfxLibrary");
                    for (const task of tasks) {
                        if (task.type === AsyncTaskType.SFX_SYNC) {
                            await processTasks([task], handleSfxSyncTask);
                        } else {
                            await processTasks([task], handleSfxCleanTask);
                        }
                    }
                }
            },
            {
                type: AsyncTaskType.AUDIO_DIRECTOR_APPLY,
                handlerPath: "@/lib/taskHandlers/audioDirectorApply",
                handlerName: "handleAudioDirectorApplyTask",
                staleCutoff: getStaleCutoff(5),
                take: 2,
            },
            {
                type: AsyncTaskType.SERIES_SYNC,
                handlerPath: "@/lib/taskHandlers/seriesSync",
                handlerName: "handleSeriesSyncTask",
                staleCutoff: getStaleCutoff(10),
                take: 1,
            },
            {
                type: AsyncTaskType.CHARACTER_SNAPSHOT_BULK,
                handlerPath: "@/lib/taskHandlers/characterSnapshot",
                handlerName: "handleCharacterSnapshotBulkTask",
                staleCutoff: getStaleCutoff(5),
                take: 2,
            },
            {
                type: AsyncTaskType.SOUND_DESIGN_ANALYSIS,
                handlerPath: "@/lib/taskHandlers/soundDesignAnalysis",
                handlerName: "handleSoundDesignAnalysisTask",
                staleCutoff: getStaleCutoff(10),
                take: 1,
            },
            {
                type: AsyncTaskType.ASSET_PROMOTE_BULK,
                handlerPath: "@/lib/taskHandlers/assetPromote",
                handlerName: "handleAssetPromoteBulkTask",
                staleCutoff: getStaleCutoff(5),
                take: 1,
            },
            {
                type: AsyncTaskType.ASSET_SYNC_BULK,
                handlerPath: "@/lib/taskHandlers/assetSync",
                handlerName: "handleAssetSyncBulkTask",
                staleCutoff: getStaleCutoff(5),
                take: 1,
            },

            // --- Internal Queue Processing (New additions to config) ---
            {
                type: AsyncTaskType.AUDIO_GENERATION,
                handlerPath: "@/lib/taskHandlers", // Imported from index
                handlerName: "handleAudioTaskExecution",
                staleCutoff: getStaleCutoff(5),
                take: 3,
                orderBy: { createdAt: "asc" },
                // Use custom adapter since handler is imported from index not specific file
                adapter: async (task) => {
                    const { handleAudioTaskExecution } = await import("@/lib/taskHandlers");
                    return handleAudioTaskExecution(task);
                }
            },
            {
                type: AsyncTaskType.IMAGE_GENERATION,
                handlerPath: "@/lib/taskHandlers/imageQueue",
                handlerName: "handleQueuedImageTask",
                staleCutoff: getStaleCutoff(5),
                take: 1,
            },
            {
                type: AsyncTaskType.PANEL_GENERATION,
                handlerPath: "@/lib/taskHandlers/panelQueue",
                handlerName: "handleQueuedPanelTask",
                staleCutoff: getStaleCutoff(10),
                take: 1,
            }
        ];

        // Generic processor function
        const processTaskType = async (config: TaskConfig) => {
            // Build query
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const where: any = {
                episodeId,
            };

            // Handle single or multiple types
            if (Array.isArray(config.type)) {
                where.type = { in: config.type };
            } else {
                where.type = config.type;
            }

            // Handle panelId filter for queues (implicit rule: tasks with panelId are queued)
            // But some above tasks don't need it. The original code for audio/panel had panelId checks.
            // For now, let's stick to the original query logic:
            // If it's a queued task (Audio, Image, Panel), originally it might check panelId {not: null}
            // BUT, usually these tasks always have panelId. Let's keep it simple.

            if (config.type === AsyncTaskType.AUDIO_GENERATION ||
                config.type === AsyncTaskType.VIDEO_GENERATION ||
                config.type === AsyncTaskType.PANEL_GENERATION) {
                // Queued tasks typically imply panel association? 
                // Actually original audio query had panelId: { not: null }.
            }

            if (config.staleCutoff) {
                where.OR = [
                    { status: "PENDING" },
                    { status: "RUNNING", updatedAt: { lt: config.staleCutoff } },
                ];
            } else {
                where.status = { in: ["PENDING", "RUNNING"] };
            }

            // Special queries for some types (mimicking original logic strictly)
            if (config.type === AsyncTaskType.AUDIO_GENERATION) {
                where.panelId = { not: null };
            }

            const tasks = await prisma.asyncTask.findMany({
                where,
                take: config.take,
                orderBy: config.orderBy,
            });

            if (tasks.length === 0) return;

            // Use custom handler if provided (for complex loops like SFX)
            if (config.customHandler) {
                await config.customHandler(tasks);
                return;
            }

            // Use adapter if provided
            if (config.adapter) {
                await processTasks(tasks, config.adapter);
                return;
            }

            // Fallback to dynamic import
            if (config.handlerPath && config.handlerName) {
                const handlerModule = await import(config.handlerPath);
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const handler = (handlerModule as any)[config.handlerName];
                if (handler) {
                    await processTasks(tasks, handler);
                } else {
                    console.error(`Handler ${config.handlerName} not found in ${config.handlerPath}`);
                }
            }
        };

        // Execute all configured task processors
        for (const config of taskConfigs) {
            await processTaskType(config);
        }

        // --- External Polling & Special Queue Logic (kept separate for now) ---

        // Find all running tasks that have external IDs (external API polling)
        const runningTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                status: { in: ["PENDING", "RUNNING"] },
                externalId: { not: null },
            },
        });

        for (const task of runningTasks) {
            // Handle Suno API tasks
            if ((task.type === AsyncTaskType.BGM_GENERATION || task.type === AsyncTaskType.SFX_GENERATION) && task.externalId && task.model === "suno") {
                recordResult(await handleSunoTaskPoll(task, episodeId));
                continue;
            }
            // Handle video generation tasks
            if (task.type === AsyncTaskType.VIDEO_GENERATION && task.externalId && task.model) {
                recordResult(await handleVideoTaskPoll(task, episodeId));
                continue;
            }
        }

        // Handle queued video generation tasks (internal queue with special dependency check)
        // Kept separate because of `canProcessVideoTask` check
        const { canProcessVideoTask } = await import("@/lib/taskHandlers/videoQueue");
        const queuedVideoTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: AsyncTaskType.VIDEO_GENERATION,
                status: { in: ["PENDING", "RUNNING"] },
                externalId: null,
                panelId: { not: null },
            },
            orderBy: { createdAt: "asc" },
            take: 10,
        });

        const processableTasks = [];
        for (const task of queuedVideoTasks) {
            if (task.panelId) {
                const canProcess = await canProcessVideoTask(task.panelId);
                if (canProcess) {
                    processableTasks.push(task);
                    if (processableTasks.length >= 5) break;
                }
            }
        }
        await processTasks(processableTasks, handleQueuedVideoTask);

        // Handle stuck VIDEO_STITCH tasks
        const STITCH_TIMEOUT_MS = 10 * 60 * 1000;
        const PROGRESS_STUCK_MS = 5 * 60 * 1000;
        const stuckStitchTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: AsyncTaskType.VIDEO_STITCH,
                status: "RUNNING",
            },
        });

        for (const task of stuckStitchTasks) {
            const taskAge = Date.now() - task.createdAt.getTime();
            const timeSinceUpdate = Date.now() - task.updatedAt.getTime();
            const isTimeout = taskAge > STITCH_TIMEOUT_MS;
            const isProgressStuck = timeSinceUpdate > PROGRESS_STUCK_MS && task.progress !== null && task.progress < 80;

            if (isTimeout || isProgressStuck) {
                const reason = isTimeout
                    ? `任务超时 (运行时间超过 ${STITCH_TIMEOUT_MS / 1000 / 60} 分钟)`
                    : `任务卡住 (进度 ${task.progress}% 超过 ${PROGRESS_STUCK_MS / 1000 / 60} 分钟未更新)`;

                console.warn(`[TaskPoll] VIDEO_STITCH task ${task.id} failed: ${reason}`);

                try {
                    await prisma.asyncTask.update({
                        where: { id: task.id },
                        data: { status: "FAILED", error: reason, progress: 100 },
                    });
                    const { emitTaskComplete } = await import("@/lib/socket");
                    emitTaskComplete({ taskId: task.id, episodeId, panelId: null, status: "FAILED", error: reason });
                    updatedCount++;
                    results.push({ taskId: task.id, status: "FAILED", error: reason });
                } catch (updateError) {
                    console.error(`[TaskPoll] Failed to update VIDEO_STITCH task ${task.id}:`, updateError);
                }
            }
        }

        return successResponse({
            message: `Polled tasks. Updated ${updatedCount}`,
            updated: updatedCount,
            results,
        });
    } catch (error) {
        return handleApiError(error, "poll tasks");
    }
}

/**
 * DELETE /api/episodes/:id/tasks
 * Clear all tasks for a episode (dangerous operation - requires confirmation)
 * 
 * Query parameters:
 * - confirm: "true" (required) - confirmation flag
 * - status: optional filter by status (e.g., "SUCCEEDED,FAILED" to only clear completed tasks)
 */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const episodeId = await getEpisodeId(params);
        const { searchParams } = new URL(req.url);

        // Require explicit confirmation
        const confirm = searchParams.get("confirm");
        if (confirm !== "true") {
            return badRequestResponse("此操作需要确认。请设置 confirm=true 参数。");
        }

        // Optional status filter (comma-separated)
        const statusFilter = searchParams.get("status");

        // Build where clause
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const where: any = { episodeId };

        if (statusFilter) {
            const statuses = statusFilter.split(",").map(s => s.trim().toUpperCase());
            // Validate statuses
            const validStatuses = Object.values(AsyncTaskStatus);
            const invalidStatuses = statuses.filter(s => !validStatuses.includes(s as AsyncTaskStatus));
            if (invalidStatuses.length > 0) {
                return badRequestResponse(`无效的任务状态: ${invalidStatuses.join(", ")}`);
            }
            where.status = { in: statuses };
        }

        // Count tasks before deletion for response
        const taskCount = await prisma.asyncTask.count({ where });

        // Delete tasks
        const { count } = await prisma.asyncTask.deleteMany({ where });

        return successResponse({
            message: `已清空 ${count} 个任务`,
            deleted: count,
            total: taskCount,
        });
    } catch (error) {
        return handleApiError(error, "clear tasks");
    }
}
