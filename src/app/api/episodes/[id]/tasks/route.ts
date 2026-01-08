import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getEpisodeId, handleApiError, successResponse, badRequestResponse } from "@/lib/apiUtils";
import { AsyncTaskStatus } from "@prisma/client";
import { processEpisodeTasks } from "@/lib/taskPoller";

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
        const { updatedCount, results } = await processEpisodeTasks(episodeId);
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
