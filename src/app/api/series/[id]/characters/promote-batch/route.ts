import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { AsyncTaskType } from "@prisma/client";
import { z } from "zod";

const batchPromoteSchema = z.object({
    characterIds: z.array(z.string()).min(1, "At least one character ID is required"),
});

/**
 * POST /api/series/[id]/characters/promote-batch
 * Batch promote episode characters to series character templates
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        const series = await prisma.series.findUnique({ where: { id: seriesId } });
        if (!series) {
            return errorResponse("Series not found", 404);
        }

        const body = await request.json();
        const { characterIds } = batchPromoteSchema.parse(body);

        // For batch operations, always use async task
        // Get episode ID from first character
        const firstChar = await prisma.character.findUnique({
            where: { id: characterIds[0] },
            select: { episodeId: true },
        });

        if (!firstChar) {
            return errorResponse("First character not found", 404);
        }

        const task = await prisma.asyncTask.create({
            data: {
                episodeId: firstChar.episodeId,
                type: AsyncTaskType.ASSET_PROMOTE_BULK,
                status: "PENDING",
                metadata: JSON.stringify({ characterIds }),
            }
        });

        return successResponse({
            taskId: task.id,
            message: `批量提升任务已排队（${characterIds.length} 个角色）`
        }, 202);

    } catch (error) {
        return handleApiError(error, "batch promote characters to series");
    }
}
