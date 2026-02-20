/**
 * API Route: /api/series/[id]/novel/parse
 * Parses uploaded novel text into chapters
 */

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { requireSeriesOwnership } from "@/lib/auth/utils";
import { parseNovelChapters } from "@/lib/ai/story/novel";
import { z } from "zod";

const parseRequestSchema = z.object({
    rawText: z.string().min(100),
    filename: z.string().optional()
});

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

        const body = await request.json();
        const { rawText, filename } = parseRequestSchema.parse(body);

        // 1. Verify series exists
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
            include: { outline: true }
        });

        if (!series) {
            return errorResponse("Series not found", 404);
        }

        // 2. Parse chapters
        const chapters = parseNovelChapters(rawText);

        // 3. Update SeriesOutline with parsed chapters
        // If outline doesn't exist, create it
        const outlineData = {
            parsedChapters: JSON.stringify(chapters),
            sourceMaterialId: filename // Storing filename as simple ID for now
        };

        if (series.outline) {
            await prisma.seriesOutline.update({
                where: { id: series.outline.id },
                data: outlineData
            });
        } else {
            await prisma.seriesOutline.create({
                data: {
                    seriesId,
                    logline: "Imported Novel",
                    // Use a truncated version of raw text as rawOutline if needed, but not efficient for full novel
                    // Keeping rawOutline empty or minimal for now
                    rawOutline: rawText.slice(0, 5000),
                    ...outlineData
                }
            });
        }

        return successResponse({
            chapterCount: chapters.length,
            chapters: chapters
        });

    } catch (error) {
        return handleApiError(error, "parse novel");
    }
}
