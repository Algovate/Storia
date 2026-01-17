import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { AsyncTaskType } from "@prisma/client";
import { z } from "zod";

const batchSyncSchema = z.object({
    characterIds: z.array(z.string()).min(1, "至少需要一个角色 ID"),
    direction: z.enum(["to-series", "from-series"]).optional().default("to-series"),
});

/**
 * POST /api/episodes/[id]/characters/sync-batch
 * Batch sync episode characters to/from series character templates
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: episodeId } = await params;
    try {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: { id: true, seriesId: true },
        });

        if (!episode) {
            return errorResponse("项目未找到", 404);
        }

        if (!episode.seriesId) {
            return errorResponse("项目未关联系列", 400);
        }

        const body = await request.json();
        const { characterIds, direction } = batchSyncSchema.parse(body);

        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.ASSET_SYNC_BULK,
                status: "PENDING",
                metadata: JSON.stringify({ characterIds, direction }),
            }
        });

        return successResponse({
            taskId: task.id,
            message: `批量同步任务已排队（${characterIds.length} 个角色）`
        }, 202);

    } catch (error) {
        return handleApiError(error, "批量同步角色到系列");
    }
}
