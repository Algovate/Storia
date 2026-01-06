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
        const staleCutoffs = {
            audio: new Date(now - 5 * 60 * 1000),
            story: new Date(now - 10 * 60 * 1000),
            image: new Date(now - 5 * 60 * 1000),
            panel: new Date(now - 10 * 60 * 1000),
            thumbnail: new Date(now - 5 * 60 * 1000),
            export: new Date(now - 15 * 60 * 1000),
            action: new Date(now - 5 * 60 * 1000),
            sfx: new Date(now - 20 * 60 * 1000),
            audioPlan: new Date(now - 5 * 60 * 1000),
        };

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

        // Find AI analysis tasks (internal async processing)
        const analysisTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                status: { in: ["PENDING", "RUNNING"] },
                type: "AI_ANALYSIS",
            },
        });

        const { handleAIAnalysisTask } = await import("@/lib/taskHandlers/aiAnalysis");
        await processTasks(analysisTasks, handleAIAnalysisTask);

        // Handle Story Generation Tasks (internal async processing)
        const storyGenTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: "STORY_GENERATION",
                OR: [
                    { status: "PENDING" },
                    { status: "RUNNING", updatedAt: { lt: staleCutoffs.story } },
                ],
            },
        });

        const { handleStoryGenerationTask } = await import("@/lib/taskHandlers/story");
        await processTasks(storyGenTasks, handleStoryGenerationTask);

        // Handle Story Parsing Tasks (internal async processing)
        const storyParseTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: "STORY_PARSING",
                OR: [
                    { status: "PENDING" },
                    { status: "RUNNING", updatedAt: { lt: staleCutoffs.story } },
                ],
            },
        });

        const { handleStoryParsingTask } = await import("@/lib/taskHandlers/story");
        await processTasks(storyParseTasks, handleStoryParsingTask);

        // Handle thumbnail generation tasks (internal async processing)
        const thumbnailTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: AsyncTaskType.THUMBNAIL_GENERATION,
                OR: [
                    { status: "PENDING" },
                    { status: "RUNNING", updatedAt: { lt: staleCutoffs.thumbnail } },
                ],
            },
            take: 2,
        });

        const { handleThumbnailTask } = await import("@/lib/taskHandlers/thumbnail");
        await processTasks(thumbnailTasks, handleThumbnailTask);

        // Handle export tasks (internal async processing)
        const exportTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: AsyncTaskType.EXPORT_GENERATION,
                OR: [
                    { status: "PENDING" },
                    { status: "RUNNING", updatedAt: { lt: staleCutoffs.export } },
                ],
            },
            take: 1,
        });

        const { handleExportTask } = await import("@/lib/taskHandlers/export");
        await processTasks(exportTasks, handleExportTask);

        // Handle action semantic tasks (internal async processing)
        const actionTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: AsyncTaskType.ACTION_SEMANTIC,
                OR: [
                    { status: "PENDING" },
                    { status: "RUNNING", updatedAt: { lt: staleCutoffs.action } },
                ],
            },
            take: 3,
        });

        const { handleActionSemanticTask } = await import("@/lib/taskHandlers/actionSemantic");
        await processTasks(actionTasks, handleActionSemanticTask);

        // Handle SFX library sync/clean tasks (internal async processing)
        const sfxLibraryTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: { in: [AsyncTaskType.SFX_SYNC, AsyncTaskType.SFX_CLEAN] },
                OR: [
                    { status: "PENDING" },
                    { status: "RUNNING", updatedAt: { lt: staleCutoffs.sfx } },
                ],
            },
            take: 1,
        });

        const { handleSfxSyncTask, handleSfxCleanTask } = await import("@/lib/taskHandlers/sfxLibrary");
        for (const task of sfxLibraryTasks) {
            if (task.type === AsyncTaskType.SFX_SYNC) {
                await processTasks([task], handleSfxSyncTask);
            } else {
                await processTasks([task], handleSfxCleanTask);
            }
        }

        // Handle audio director apply tasks (internal async processing)
        const audioPlanTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: AsyncTaskType.AUDIO_DIRECTOR_APPLY,
                OR: [
                    { status: "PENDING" },
                    { status: "RUNNING", updatedAt: { lt: staleCutoffs.audioPlan } },
                ],
            },
            take: 2,
        });

        const { handleAudioDirectorApplyTask } = await import("@/lib/taskHandlers/audioDirectorApply");
        await processTasks(audioPlanTasks, handleAudioDirectorApplyTask);

        // Handle series sync tasks (internal async processing)
        const seriesSyncTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: AsyncTaskType.SERIES_SYNC,
                OR: [
                    { status: "PENDING" },
                    { status: "RUNNING", updatedAt: { lt: new Date(now - 10 * 60 * 1000) } },
                ],
            },
            take: 1, // Process one series sync at a time
        });

        const { handleSeriesSyncTask } = await import("@/lib/taskHandlers/seriesSync");
        await processTasks(seriesSyncTasks, handleSeriesSyncTask);


        // Handle character snapshot bulk tasks (internal async processing)
        const snapshotTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: AsyncTaskType.CHARACTER_SNAPSHOT_BULK,
                OR: [
                    { status: "PENDING" },
                    { status: "RUNNING", updatedAt: { lt: new Date(now - 5 * 60 * 1000) } },
                ],
            },
            take: 2, // Process up to 2 snapshot tasks concurrently
        });

        const { handleCharacterSnapshotBulkTask } = await import("@/lib/taskHandlers/characterSnapshot");
        await processTasks(snapshotTasks, handleCharacterSnapshotBulkTask);


        // Handle sound design analysis tasks (internal async processing)
        const soundDesignTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: AsyncTaskType.SOUND_DESIGN_ANALYSIS,
                OR: [
                    { status: "PENDING" },
                    { status: "RUNNING", updatedAt: { lt: new Date(now - 10 * 60 * 1000) } },
                ],
            },
            take: 1, // Process one sound design task at a time (can be CPU intensive)
        });

        const { handleSoundDesignAnalysisTask } = await import("@/lib/taskHandlers/soundDesignAnalysis");
        await processTasks(soundDesignTasks, handleSoundDesignAnalysisTask);


        // Handle asset promote bulk tasks (internal async processing)
        const assetPromoteTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: AsyncTaskType.ASSET_PROMOTE_BULK,
                OR: [
                    { status: "PENDING" },
                    { status: "RUNNING", updatedAt: { lt: new Date(now - 5 * 60 * 1000) } },
                ],
            },
            take: 1, // Process one promotion task at a time
        });

        const { handleAssetPromoteBulkTask } = await import("@/lib/taskHandlers/assetPromote");
        await processTasks(assetPromoteTasks, handleAssetPromoteBulkTask);


        // Handle asset sync bulk tasks (internal async processing)
        const assetSyncTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: AsyncTaskType.ASSET_SYNC_BULK,
                OR: [
                    { status: "PENDING" },
                    { status: "RUNNING", updatedAt: { lt: new Date(now - 5 * 60 * 1000) } },
                ],
            },
            take: 1, // Process one sync task at a time
        });

        const { handleAssetSyncBulkTask } = await import("@/lib/taskHandlers/assetSync");
        await processTasks(assetSyncTasks, handleAssetSyncBulkTask);


        // Find all running tasks that have external IDs (external API polling)
        const runningTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                status: { in: ["PENDING", "RUNNING"] },
                externalId: { not: null },
            },
        });

        for (const task of runningTasks) {
            // Handle Suno API tasks (BGM and SFX generation)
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

        // Handle queued video generation tasks (internal queue)
        // Process up to 5 tasks concurrently to improve throughput
        // This ensures batch operations start processing quickly
        // Filter out tasks whose panel dependencies are not yet satisfied
        const { canProcessVideoTask } = await import("@/lib/taskHandlers/videoQueue");

        // Find queued video tasks - include both PENDING and RUNNING tasks without externalId
        // RUNNING without externalId means the task was started but API call failed or didn't return taskId
        const queuedVideoTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: AsyncTaskType.VIDEO_GENERATION,
                status: { in: ["PENDING", "RUNNING"] }, // Also check RUNNING tasks without externalId
                externalId: null,
                panelId: { not: null },
            },
            orderBy: { createdAt: "asc" },
            take: 10, // Fetch more since some may be filtered out
        });

        // Filter tasks to only include those with satisfied dependencies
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

        // Handle queued audio generation tasks (internal queue)
        const audioTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: AsyncTaskType.AUDIO_GENERATION,
                panelId: { not: null },
                OR: [
                    { status: "PENDING" },
                    { status: "RUNNING", updatedAt: { lt: staleCutoffs.audio } },
                ],
            },
            orderBy: { createdAt: "asc" },
            take: 3,
        });

        await processTasks(audioTasks, handleAudioTaskExecution);

        // Handle queued image generation tasks (e.g. scene references)
        const imageTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: AsyncTaskType.IMAGE_GENERATION,
                OR: [
                    { status: "PENDING" },
                    { status: "RUNNING", updatedAt: { lt: staleCutoffs.image } },
                ],
            },
            take: 1, // Process only 1 image task per tick to avoid timeouts
        });

        const { handleQueuedImageTask } = await import("@/lib/taskHandlers/imageQueue");
        await processTasks(imageTasks, handleQueuedImageTask);

        // Handle queued panel generation tasks
        const panelTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId,
                type: AsyncTaskType.PANEL_GENERATION,
                OR: [
                    { status: "PENDING" },
                    { status: "RUNNING", updatedAt: { lt: staleCutoffs.panel } },
                ],
            },
            take: 1, // Process 1 panel at a time per tick
        });

        const { handleQueuedPanelTask } = await import("@/lib/taskHandlers/panelQueue");
        await processTasks(panelTasks, handleQueuedPanelTask);

        // Handle stuck VIDEO_STITCH tasks (internal processing, no external API)
        // Check for tasks that have been running too long
        // Use shorter timeout for VIDEO_STITCH (10 minutes) since it's CPU-intensive and shouldn't take that long
        // Also check if progress hasn't changed for a while (stuck indicator)
        const STITCH_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes
        const PROGRESS_STUCK_MS = 5 * 60 * 1000; // 5 minutes without progress change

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

            // Check for timeout or stuck progress (progress hasn't changed for 5 minutes and is still low)
            const isTimeout = taskAge > STITCH_TIMEOUT_MS;
            const isProgressStuck = timeSinceUpdate > PROGRESS_STUCK_MS &&
                task.progress !== null &&
                task.progress < 80; // Progress should reach 80% after stitching completes

            if (isTimeout || isProgressStuck) {
                const reason = isTimeout
                    ? `任务超时 (运行时间超过 ${STITCH_TIMEOUT_MS / 1000 / 60} 分钟)`
                    : `任务卡住 (进度 ${task.progress}% 超过 ${PROGRESS_STUCK_MS / 1000 / 60} 分钟未更新)`;

                console.warn(`[TaskPoll] VIDEO_STITCH task ${task.id} failed: ${reason} (age: ${Math.round(taskAge / 1000 / 60)} min, progress: ${task.progress}%, last update: ${Math.round(timeSinceUpdate / 1000 / 60)} min ago)`);

                try {
                    await prisma.asyncTask.update({
                        where: { id: task.id },
                        data: {
                            status: "FAILED",
                            error: reason,
                            progress: 100,
                        },
                    });

                    const { emitTaskComplete } = await import("@/lib/socket");
                    emitTaskComplete({
                        taskId: task.id,
                        episodeId,
                        panelId: null,
                        status: "FAILED",
                        error: reason,
                    });

                    updatedCount++;
                    results.push({ taskId: task.id, status: "FAILED", error: reason });
                } catch (updateError) {
                    console.error(`[TaskPoll] Failed to update VIDEO_STITCH task ${task.id}:`, updateError);
                }
            }
        }

        return successResponse({
            message: `Polled ${analysisTasks.length + runningTasks.length} tasks, processed ${queuedVideoTasks.length} video tasks, processed ${audioTasks.length} audio tasks, checked ${stuckStitchTasks.length} stitch tasks, updated ${updatedCount}`,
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
