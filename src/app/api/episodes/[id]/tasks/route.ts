import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { getEpisodeId, handleApiError, successResponse, badRequestResponse } from "@/lib/api/utils";
import { AsyncTaskStatus, AsyncTaskType } from "@prisma/client";
import { processEpisodeTasks } from "@/lib/tasks/poller";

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
 *
 * Query parameters:
 * - status: optional filter by status (e.g., "PENDING")
 * - type: optional filter by type (e.g., "STORY_GENERATION")
 * - page: optional page number (default 1)
 * - pageSize: optional page size (default 50, max 100)
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const episodeId = await getEpisodeId(params);
        const { searchParams } = new URL(req.url);
        const status = searchParams.get("status");
        const type = searchParams.get("type");
        const panelId = searchParams.get("panelId");
        const pageRaw = Number(searchParams.get("page") || 1);
        const page = Number.isFinite(pageRaw) ? Math.max(1, pageRaw) : 1;
        const pageSizeRaw = Number(searchParams.get("pageSize") || 50);
        const pageSize = Number.isFinite(pageSizeRaw) ? Math.min(100, Math.max(1, pageSizeRaw)) : 50;
        const skip = (page - 1) * pageSize;

        // Validate status/type filters
        if (status) {
            const validStatuses = Object.values(AsyncTaskStatus);
            if (!validStatuses.includes(status as AsyncTaskStatus)) {
                return badRequestResponse(`无效的任务状态: ${status}`);
            }
        }
        if (type) {
            const validTypes = Object.values(AsyncTaskType);
            if (!validTypes.includes(type as AsyncTaskType)) {
                return badRequestResponse(`无效的任务类型: ${type}`);
            }
        }

        // Build where clause
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const where: any = { episodeId };
        if (status) where.status = status;
        if (type) where.type = type;
        if (panelId) where.panelId = panelId;

        const [tasks, groupedStats, totalCount] = await prisma.$transaction([
            prisma.asyncTask.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip,
                take: pageSize,
                select: {
                    id: true,
                    episodeId: true,
                    status: true,
                    type: true,
                    panelId: true,
                    externalId: true,
                    model: true,
                    resultUrl: true,
                    error: true,
                    createdAt: true,
                    updatedAt: true,
                    panel: {
                        select: {
                            id: true,
                            order: true,
                            action: true,
                        },
                    },
                    metadata: true,
                },
            }),
            prisma.asyncTask.groupBy({
                by: ["status"],
                where,
                _count: { status: true },
                orderBy: {
                    _count: {
                        status: 'desc'
                    }
                }
            }),
            prisma.asyncTask.count({ where }),
        ]);

        const stats = {
            total: totalCount,
            pending: 0,
            running: 0,
            succeeded: 0,
            failed: 0,
        };
        for (const group of groupedStats) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const count = (group._count as any)?.status ?? 0;
            if (group.status === "PENDING") stats.pending = count;
            if (group.status === "RUNNING") stats.running = count;
            if (group.status === "SUCCEEDED") stats.succeeded = count;
            if (group.status === "FAILED") stats.failed = count;
        }

        return successResponse({
            tasks: tasks as TaskWithPanel[],
            stats,
            page,
            pageSize,
            total: totalCount,
        });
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
