/**
 * API Route: /api/series/[id]/novel/plan-arcs
 * Plans story arcs based on parsed chapters using AI
 */

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { requireSeriesOwnership } from "@/lib/auth/utils";
import { planStoryArcs } from "@/lib/ai/story/novel";
import { ParsedChapter } from "@/lib/ai/story/types";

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

        // 1. Fetch Series and Outline
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
            include: { outline: true }
        });

        if (!series || !series.outline) {
            return errorResponse("Series or Outline not found. Please parse novel first.", 404);
        }

        const outline = series.outline;

        if (!outline.parsedChapters) {
            return errorResponse("No parsed chapters found. Please parse novel first.", 400);
        }

        const chapters = JSON.parse(outline.parsedChapters) as ParsedChapter[];

        // Fetch Story Bible if available (new Story Engine feature)
        const storyBible = outline.storyBible ? JSON.parse(outline.storyBible) : undefined;

        // 2. Call AI to plan arcs
        const arcs = await planStoryArcs(chapters, series.name, storyBible);

        // 3. Save arcs to SeriesOutline
        await prisma.seriesOutline.update({
            where: { id: outline.id },
            data: {
                parsedArcs: JSON.stringify(arcs)
            }
        });

        return successResponse({
            arcCount: arcs.length,
            arcs: arcs
        });

    } catch (error) {
        return handleApiError(error, "plan story arcs");
    }
}
