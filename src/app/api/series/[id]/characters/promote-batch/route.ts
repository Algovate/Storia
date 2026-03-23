import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";
import { promoteCharacterToSeries } from "@/lib/series/characterPromotion";
import { requireSeriesOwnership } from "@/lib/auth/utils";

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
        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const series = await prisma.series.findUnique({ where: { id: seriesId } });
        if (!series) {
            return errorResponse("Series not found", 404);
        }

        const body = await request.json();
        const { characterIds } = batchPromoteSchema.parse(body);

        // Perform synchronous batch promotion
        // Note: For large batches we should move to async tasks, but for < 20 items this is fine
        const results = [];
        let successCount = 0;
        let failCount = 0;

        for (const charId of characterIds) {
            const res = await promoteCharacterToSeries(seriesId, charId);
            results.push({
                characterId: charId,
                success: res.success,
                error: res.error,
                seriesCharacterId: res.seriesCharacterId
            });
            if (res.success) successCount++;
            else failCount++;
        }

        return successResponse({
            successCount,
            failCount,
            total: characterIds.length,
            results,
            message: `批量提升完成：成功 ${successCount} 个，失败 ${failCount} 个`
        }, 200);

    } catch (error) {
        return handleApiError(error, "batch promote characters to series");
    }
}
