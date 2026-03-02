/**
 * API Route: /api/series/[id]/novel/plan-episodes
 * Generates Episode Briefs from a specific Story Arc
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { requireSeriesOwnership } from "@/lib/auth/utils";
import { planEpisodesForArc } from "@/lib/ai/story/novel";
import type { ParsedChapter, StoryArc, StoryKnowledgeBase } from "@/lib/ai/story/types";
import { z } from "zod";

const planEpisodesSchema = z.object({
    arcId: z.string(),
});

export async function POST(
    request: NextRequest,
    context: { params: Promise<{ id: string }> } // Standard Next.js route handler signature for dynamic routes
) {
    const { id: seriesId } = await context.params;

    try {
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) {
            return authResult;
        }

        const body = await request.json();
        const { arcId } = planEpisodesSchema.parse(body);

        // 1. Fetch Series Outline and Parse Data
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
            include: { outline: true }
        });

        if (!series || !series.outline) {
            return errorResponse("Series or Outline not found", 404);
        }

        const outline = series.outline as {
            id: string;
            parsedChapters?: string | null;
            parsedArcs?: string | null;
            storyBible?: string | null;
        };
        const parsedChapters = outline.parsedChapters
            ? JSON.parse(outline.parsedChapters) as ParsedChapter[]
            : [];
        const parsedArcs = outline.parsedArcs
            ? JSON.parse(outline.parsedArcs) as StoryArc[]
            : [];

        // 2. Find target Arc and relevant Chapters
        const targetArc = parsedArcs.find(a => a.id === arcId);
        if (!targetArc) {
            return errorResponse("Story Arc not found", 404);
        }

        const relevantChapters = parsedChapters.filter(ch => targetArc.chapterIds.includes(ch.id));

        if (relevantChapters.length === 0) {
            return errorResponse("No chapters found for this arc", 400);
        }

        // Fetch Story Bible if available
        const storyBible = outline.storyBible
            ? JSON.parse(outline.storyBible) as StoryKnowledgeBase
            : undefined;

        // 3. AI Plan Episodes
        const episodeBriefs = await planEpisodesForArc(targetArc, relevantChapters as ParsedChapter[], storyBible);

        // 4. Save to Database atomically to avoid partial writes on mid-loop failure.
        // Re-planning policy:
        // - Remove previous briefs under the same arc that are not linked to created episodes.
        // - Keep briefs that already created episodes to avoid losing production links.
        const savedEpisodes = await prisma.$transaction(async (tx) => {
            await tx.episodeBrief.deleteMany({
                where: {
                    seriesId,
                    arcId: targetArc.id,
                    episodeId: null,
                },
            });

            const maxEpisode = await tx.episodeBrief.findFirst({
                where: { seriesId },
                orderBy: { episodeNumber: "desc" },
            });
            let currentEpisodeNum = (maxEpisode?.episodeNumber || 0) + 1;

            const created = [];
            for (const brief of episodeBriefs) {
                const ep = await tx.episodeBrief.create({
                    data: {
                        seriesId,
                        outlineId: outline.id,
                        episodeNumber: currentEpisodeNum++,
                        title: brief.title,
                        synopsis: brief.synopsis,
                        goal: brief.goal,
                        hook: brief.hook,
                        cliffhanger: brief.cliffhanger,
                        focusCharacters: JSON.stringify(brief.focusCharacters),
                        status: "draft",
                        splitMethod: "ai",
                        splitConfidence: brief.confidence || 0.8,
                        arcId: targetArc.id,
                        sourceChapterIds: JSON.stringify(targetArc.chapterIds),
                    },
                });
                created.push(ep);
            }

            return created;
        });

        return successResponse({
            success: true,
            count: savedEpisodes.length,
            episodes: savedEpisodes
        });

    } catch (error) {
        return handleApiError(error, "plan episodes");
    }
}
