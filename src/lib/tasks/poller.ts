import prisma from "@/lib/infra/db";
import { AsyncTaskType, AsyncTaskStatus } from "@prisma/client";
import {
    handleAudioTaskExecution,
    handleQueuedVideoTask,
    handleSunoTaskPoll,
    handleVideoTaskPoll,
} from "@/lib/tasks/handlers";

export interface TaskPollResult {
    updatedCount: number;
    results: Array<{ taskId: string; status: string; error?: string }>;
}

export async function processEpisodeTasks(episodeId: string): Promise<TaskPollResult> {
    let updatedCount = 0;
    const results: Array<{ taskId: string; status: string; error?: string }> = [];
    const now = Date.now();

    const getStaleCutoff = (minutes: number) => new Date(now - minutes * 60 * 1000);

    const recordResult = (result?: { taskId: string; status: string; error?: string; updated?: boolean } | null) => {
        if (!result) return;
        updatedCount += result.updated ? 1 : 0;
        results.push(result);
    };

    const processTasks = async <T>(
        tasks: T[],
        handler: (task: T) => Promise<{ taskId: string; status: string; error?: string; updated?: boolean } | null>
    ) => {
        for (const task of tasks) {
            const result = await handler(task);
            recordResult(result);
        }
    };

    interface TaskConfig {
        type: AsyncTaskType | AsyncTaskType[];
        staleCutoff?: Date;
        take?: number;
        orderBy?: import("@prisma/client").Prisma.AsyncTaskFindManyArgs['orderBy'];
        handler: (tasks: import("@prisma/client").AsyncTask[]) => Promise<void>;
    }

    const taskConfigs: TaskConfig[] = [
        {
            type: "AI_ANALYSIS",
            handler: async (tasks) => {
                const { handleAIAnalysisTask } = await import("@/lib/tasks/handlers/aiAnalysis");
                await processTasks(tasks, handleAIAnalysisTask);
            }
        },
        {
            type: "STORY_GENERATION",
            staleCutoff: getStaleCutoff(10),
            handler: async (tasks) => {
                const { handleStoryGenerationTask } = await import("@/lib/tasks/handlers/story");
                await processTasks(tasks, handleStoryGenerationTask);
            }
        },
        {
            type: "STORY_PARSING",
            staleCutoff: getStaleCutoff(10),
            handler: async (tasks) => {
                const { handleStoryParsingTask } = await import("@/lib/tasks/handlers/story");
                await processTasks(tasks, handleStoryParsingTask);
            }
        },
        {
            type: AsyncTaskType.THUMBNAIL_GENERATION,
            staleCutoff: getStaleCutoff(5),
            take: 2,
            handler: async (tasks) => {
                const { handleThumbnailTask } = await import("@/lib/tasks/handlers/thumbnail");
                await processTasks(tasks, handleThumbnailTask);
            }
        },
        {
            type: AsyncTaskType.EXPORT_GENERATION,
            staleCutoff: getStaleCutoff(15),
            take: 1,
            handler: async (tasks) => {
                const { handleExportTask } = await import("@/lib/tasks/handlers/export");
                await processTasks(tasks, handleExportTask);
            }
        },
        {
            type: AsyncTaskType.ACTION_SEMANTIC,
            staleCutoff: getStaleCutoff(5),
            take: 3,
            handler: async (tasks) => {
                const { handleActionSemanticTask } = await import("@/lib/tasks/handlers/actionSemantic");
                await processTasks(tasks, handleActionSemanticTask);
            }
        },
        {
            type: AsyncTaskType.EXPAND_ACTION,
            staleCutoff: getStaleCutoff(5),
            take: 3,
            handler: async (tasks) => {
                const { processExpandActionTask } = await import("@/lib/tasks/handlers/expandActionQueue");
                await processTasks(tasks, async (task) => {
                    try {
                        await processExpandActionTask(task.id);
                        return { taskId: task.id, status: AsyncTaskStatus.SUCCEEDED, updated: true, error: undefined };
                    } catch (error) {
                        const message = error instanceof Error ? error.message : "Expand action failed";
                        return { taskId: task.id, status: AsyncTaskStatus.FAILED, updated: true, error: message };
                    }
                });
            }
        },
        {
            type: [AsyncTaskType.SFX_SYNC, AsyncTaskType.SFX_CLEAN],
            staleCutoff: getStaleCutoff(20),
            take: 1,
            handler: async (tasks) => {
                const { handleSfxSyncTask, handleSfxCleanTask } = await import("@/lib/tasks/handlers/sfxLibrary");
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
            staleCutoff: getStaleCutoff(5),
            take: 2,
            handler: async (tasks) => {
                const { handleAudioDirectorApplyTask } = await import("@/lib/tasks/handlers/audioDirectorApply");
                await processTasks(tasks, handleAudioDirectorApplyTask);
            }
        },
        {
            type: AsyncTaskType.SERIES_SYNC,
            staleCutoff: getStaleCutoff(10),
            take: 1,
            handler: async (tasks) => {
                const { handleSeriesSyncTask } = await import("@/lib/tasks/handlers/seriesSync");
                await processTasks(tasks, handleSeriesSyncTask);
            }
        },
        {
            type: AsyncTaskType.CHARACTER_SNAPSHOT_BULK,
            staleCutoff: getStaleCutoff(5),
            take: 2,
            handler: async (tasks) => {
                const { handleCharacterSnapshotBulkTask } = await import("@/lib/tasks/handlers/characterSnapshot");
                await processTasks(tasks, handleCharacterSnapshotBulkTask);
            }
        },
        {
            type: AsyncTaskType.SOUND_DESIGN_ANALYSIS,
            staleCutoff: getStaleCutoff(10),
            take: 1,
            handler: async (tasks) => {
                const { handleSoundDesignAnalysisTask } = await import("@/lib/tasks/handlers/soundDesignAnalysis");
                await processTasks(tasks, handleSoundDesignAnalysisTask);
            }
        },
        {
            type: AsyncTaskType.ASSET_PROMOTE_BULK,
            staleCutoff: getStaleCutoff(5),
            take: 1,
            handler: async (tasks) => {
                const { handleAssetPromoteBulkTask } = await import("@/lib/tasks/handlers/assetPromote");
                await processTasks(tasks, handleAssetPromoteBulkTask);
            }
        },
        {
            type: AsyncTaskType.ASSET_SYNC_BULK,
            staleCutoff: getStaleCutoff(5),
            take: 1,
            handler: async (tasks) => {
                const { handleAssetSyncBulkTask } = await import("@/lib/tasks/handlers/assetSync");
                await processTasks(tasks, handleAssetSyncBulkTask);
            }
        },
        {
            type: AsyncTaskType.AUDIO_GENERATION,
            staleCutoff: getStaleCutoff(5),
            take: 3,
            orderBy: { createdAt: "asc" },
            handler: async (tasks) => {
                await processTasks(tasks, handleAudioTaskExecution);
            }
        },
        {
            type: AsyncTaskType.IMAGE_GENERATION,
            staleCutoff: getStaleCutoff(5),
            take: 1,
            handler: async (tasks) => {
                const { handleQueuedImageTask } = await import("@/lib/tasks/handlers/imageQueue");
                await processTasks(tasks, handleQueuedImageTask);
            }
        },
        {
            type: AsyncTaskType.PANEL_GENERATION,
            staleCutoff: getStaleCutoff(10),
            take: 1,
            handler: async (tasks) => {
                const { handleQueuedPanelTask } = await import("@/lib/tasks/handlers/panelQueue");
                await processTasks(tasks, handleQueuedPanelTask);
            }
        },
        {
            type: AsyncTaskType.IMAGE_ARTIFACT_CLEANUP,
            staleCutoff: getStaleCutoff(60), // 1 hour stale cutoff for cleanup tasks
            take: 1,
            handler: async (tasks) => {
                const { handleImageArtifactCleanupTask } = await import("@/lib/tasks/handlers/imageArtifactCleanup");
                await processTasks(tasks, handleImageArtifactCleanupTask);
            }
        },
        {
            type: AsyncTaskType.VIDEO_ARTIFACT_CLEANUP,
            staleCutoff: getStaleCutoff(60), // 1 hour stale cutoff for cleanup tasks
            take: 1,
            handler: async (tasks) => {
                const { handleVideoArtifactCleanupTask } = await import("@/lib/tasks/handlers/videoArtifactCleanup");
                await processTasks(tasks, handleVideoArtifactCleanupTask);
            }
        },
        {
            type: [AsyncTaskType.CHARACTER_EXPORT_EPISODE, AsyncTaskType.CHARACTER_EXPORT_SERIES],
            staleCutoff: getStaleCutoff(10),
            take: 1,
            handler: async (tasks) => {
                const { handleCharacterExportTask } = await import("@/lib/tasks/handlers/characterExport");
                await processTasks(tasks, handleCharacterExportTask);
            }
        },
        {
            type: [AsyncTaskType.CHARACTER_IMPORT_EPISODE, AsyncTaskType.CHARACTER_IMPORT_SERIES],
            staleCutoff: getStaleCutoff(10),
            take: 1,
            handler: async (tasks) => {
                const { handleCharacterImportTask } = await import("@/lib/tasks/handlers/characterImport");
                await processTasks(tasks, handleCharacterImportTask);
            }
        }
    ];

    const processTaskType = async (config: TaskConfig) => {

        const where: import("@prisma/client").Prisma.AsyncTaskWhereInput = {
            episodeId,
        };

        if (Array.isArray(config.type)) {
            where.type = { in: config.type };
        } else {
            where.type = config.type;
        }

        if (config.staleCutoff) {
            where.OR = [
                { status: "PENDING" },
                { status: "RUNNING", updatedAt: { lt: config.staleCutoff } },
            ];
        } else {
            where.status = { in: ["PENDING", "RUNNING"] };
        }

        if (config.type === AsyncTaskType.AUDIO_GENERATION) {
            where.panelId = { not: null };
        }

        const tasks = await prisma.asyncTask.findMany({
            where,
            take: config.take,
            orderBy: config.orderBy,
        });

        if (tasks.length === 0) return;

        await config.handler(tasks);
    };

    for (const config of taskConfigs) {
        await processTaskType(config);
    }

    const runningTasks = await prisma.asyncTask.findMany({
        where: {
            episodeId,
            status: { in: ["PENDING", "RUNNING"] },
            externalId: { not: null },
        },
    });

    for (const task of runningTasks) {
        if ((task.type === AsyncTaskType.BGM_GENERATION || task.type === AsyncTaskType.SFX_GENERATION) && task.externalId && task.model === "suno") {
            recordResult(await handleSunoTaskPoll(task, episodeId));
            continue;
        }
        if (task.type === AsyncTaskType.VIDEO_GENERATION && task.externalId && task.model) {
            recordResult(await handleVideoTaskPoll(task, episodeId));
            continue;
        }
    }

    const { canProcessVideoTask } = await import("@/lib/tasks/handlers/videoQueue");
    const queuedVideoTasks = await prisma.asyncTask.findMany({
        where: {
            episodeId,
            type: AsyncTaskType.VIDEO_GENERATION,
            status: { in: ["PENDING", "RUNNING"] },
            externalId: null,
            // panelId: { not: null }, // Allow null panelId for character ref video duties
        },
        orderBy: { createdAt: "asc" },
        take: 10,
    });

    const processableTasks = [];
    for (const task of queuedVideoTasks) {
        const rawMetadata = task.metadata ? JSON.parse(task.metadata) : {};
        const isCharacterRefVideo = rawMetadata.subType === 'CHARACTER_REF_VIDEO';

        if (task.panelId || isCharacterRefVideo) {
            const canProcess = await canProcessVideoTask();
            if (canProcess) {
                processableTasks.push(task);
                if (processableTasks.length >= 5) break;
            }
        }
    }
    await processTasks(processableTasks, handleQueuedVideoTask);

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
                const { emitTaskComplete } = await import("@/lib/ws");
                emitTaskComplete({ taskId: task.id, episodeId, panelId: null, status: "FAILED", error: reason });
                updatedCount++;
                results.push({ taskId: task.id, status: "FAILED", error: reason });
            } catch (updateError) {
                console.error(`[TaskPoll] Failed to update VIDEO_STITCH task ${task.id}:`, updateError);
            }
        }
    }

    return {
        updatedCount,
        results,
    };
}
