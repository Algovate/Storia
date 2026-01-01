import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse, badRequestResponse } from "@/lib/apiUtils";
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
 * GET /api/projects/:id/tasks
 * Get all async tasks for a project, optionally filtered by status or type
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const projectId = await getProjectId(params);
        const { searchParams } = new URL(req.url);
        const status = searchParams.get("status");
        const type = searchParams.get("type");
        const panelId = searchParams.get("panelId");

        // Build where clause
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const where: any = { projectId };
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
 * POST /api/projects/:id/tasks
 * Poll external APIs for task status updates and update database
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const projectId = await getProjectId(params);

        let updatedCount = 0;
        const results: Array<{ taskId: string; status: string; error?: string }> = [];

        // Find AI analysis tasks (internal async processing)
        const analysisTasks = await prisma.asyncTask.findMany({
            where: {
                projectId,
                status: { in: ["PENDING", "RUNNING"] },
                type: "AI_ANALYSIS",
            },
        });

        for (const task of analysisTasks) {
            const { handleAIAnalysisTask } = await import("@/lib/taskHandlers/aiAnalysis");
            const result = await handleAIAnalysisTask(task);
            if (result) {
                updatedCount += result.updated ? 1 : 0;
                results.push(result);
            }
        }

        // Find all running tasks that have external IDs (external API polling)
        const runningTasks = await prisma.asyncTask.findMany({
            where: {
                projectId,
                status: { in: ["PENDING", "RUNNING"] },
                externalId: { not: null },
            },
        });

        for (const task of runningTasks) {
            // Handle Suno API tasks (BGM and SFX generation)
            if ((task.type === AsyncTaskType.BGM_GENERATION || task.type === AsyncTaskType.SFX_GENERATION) && task.externalId && task.model === "suno") {
                const result = await handleSunoTaskPoll(task, projectId);
                if (result) {
                    updatedCount += result.updated ? 1 : 0;
                    results.push(result);
                }
                continue;
            }

            // Handle video generation tasks
            if (task.type === AsyncTaskType.VIDEO_GENERATION && task.externalId && task.model) {
                const result = await handleVideoTaskPoll(task, projectId);
                if (result) {
                    updatedCount += result.updated ? 1 : 0;
                    results.push(result);
                }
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
                projectId,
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

        for (const task of processableTasks) {
            const result = await handleQueuedVideoTask(task);
            if (result) {
                updatedCount += result.updated ? 1 : 0;
                results.push(result);
            }
        }

        // Handle queued audio generation tasks (internal queue)
        const audioTasks = await prisma.asyncTask.findMany({
            where: {
                projectId,
                type: AsyncTaskType.AUDIO_GENERATION,
                status: "PENDING",
                panelId: { not: null },
            },
            orderBy: { createdAt: "asc" },
            take: 3,
        });

        for (const task of audioTasks) {
            const result = await handleAudioTaskExecution(task);
            if (result) {
                updatedCount += result.updated ? 1 : 0;
                results.push(result);
            }
        }

        // Handle queued image generation tasks (e.g. scene references)
        const imageTasks = await prisma.asyncTask.findMany({
            where: {
                projectId,
                type: AsyncTaskType.IMAGE_GENERATION,
                status: { in: ["PENDING", "RUNNING"] },
            },
            take: 1, // Process only 1 image task per tick to avoid timeouts
        });

        for (const task of imageTasks) {
            const { handleQueuedImageTask } = await import("@/lib/taskHandlers/imageQueue");
            const result = await handleQueuedImageTask(task);
            if (result) {
                updatedCount += result.updated ? 1 : 0;
                results.push(result);
            }
        }

        // Handle queued panel generation tasks
        const panelTasks = await prisma.asyncTask.findMany({
            where: {
                projectId,
                type: AsyncTaskType.PANEL_GENERATION,
                status: { in: ["PENDING", "RUNNING"] },
            },
            take: 1, // Process 1 panel at a time per tick
        });

        for (const task of panelTasks) {
            const { handleQueuedPanelTask } = await import("@/lib/taskHandlers/panelQueue");
            const result = await handleQueuedPanelTask(task);
            if (result) {
                updatedCount += result.updated ? 1 : 0;
                results.push(result);
            }
        }

        // Handle stuck VIDEO_STITCH tasks (internal processing, no external API)
        // Check for tasks that have been running too long
        // Use shorter timeout for VIDEO_STITCH (10 minutes) since it's CPU-intensive and shouldn't take that long
        // Also check if progress hasn't changed for a while (stuck indicator)
        const STITCH_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes
        const PROGRESS_STUCK_MS = 5 * 60 * 1000; // 5 minutes without progress change

        const stuckStitchTasks = await prisma.asyncTask.findMany({
            where: {
                projectId,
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
                        projectId,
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
 * DELETE /api/projects/:id/tasks
 * Clear all tasks for a project (dangerous operation - requires confirmation)
 * 
 * Query parameters:
 * - confirm: "true" (required) - confirmation flag
 * - status: optional filter by status (e.g., "SUCCEEDED,FAILED" to only clear completed tasks)
 */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const projectId = await getProjectId(params);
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
        const where: any = { projectId };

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
