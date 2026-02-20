
/**
 * API Route: /api/series/[id]/novel/clear
 * Clears uploaded novel text and parsed chapters
 */

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { requireSeriesOwnership } from "@/lib/auth/utils";

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;

    try {
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) {
            return authResult;
        }

        // 1. Verify series exists
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
            include: { outline: true }
        });

        if (!series) {
            return errorResponse("Series not found", 404);
        }

        if (!series.outline) {
            return successResponse({ message: "Nothing to clear" });
        }

        // 2. Clear parsedChapters and sourceMaterialId 
        await prisma.seriesOutline.update({
            where: { id: series.outline.id },
            data: {
                parsedChapters: null,
                sourceMaterialId: null,
                // We keep arcs and storyBible as they might be independent or useful history
            } as any
        });

        return successResponse({
            message: "Novel data cleared successfully"
        });

    } catch (error) {
        return handleApiError(error, "clear novel data");
    }
}
