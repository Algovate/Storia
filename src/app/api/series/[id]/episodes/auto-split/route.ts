import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";
import { splitStoryIntoEpisodes } from "@/lib/ai/episodeSplitter";

const autoSplitSchema = z.object({
    rawText: z.string().min(100, "Story text must be at least 100 characters"),
    targetEpisodes: z.number().int().min(1).max(50).optional(),
    targetDuration: z.number().int().min(1).max(60).optional(), // minutes
    splitStrategy: z.enum(["plot_points", "even", "hybrid"]).default("hybrid"),
});

/**
 * POST /api/series/[id]/episodes/auto-split
 * Automatically split a long story into episode briefs using AI
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        // Verify series exists
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
            include: { outline: true },
        });

        if (!series) {
            return errorResponse("Series not found", 404);
        }

        const body = await request.json();
        const data = autoSplitSchema.parse(body);

        // Ensure outline exists
        let outline = series.outline;
        if (!outline) {
            // Create a default outline
            outline = await prisma.seriesOutline.create({
                data: {
                    seriesId,
                    logline: "AI 智能分集生成的系列大纲",
                    rawOutline: data.rawText,
                },
            });
        } else {
            // Update outline with raw text if provided
            outline = await prisma.seriesOutline.update({
                where: { id: outline.id },
                data: { rawOutline: data.rawText },
            });
        }

        // Call AI to split story
        const splitResult = await splitStoryIntoEpisodes(data.rawText, {
            targetEpisodes: data.targetEpisodes,
            targetDurationMinutes: data.targetDuration,
            splitStrategy: data.splitStrategy,
        });

        // Get current max episode number to avoid duplicates
        const maxEpisode = await prisma.episodeBrief.aggregate({
            where: { seriesId },
            _max: { episodeNumber: true },
        });
        const startEpisodeNumber = (maxEpisode._max.episodeNumber || 0);

        // Create EpisodeBriefs from AI output
        const createdBriefs = await Promise.all(
            splitResult.episodes.map(async (ep) => {
                return prisma.episodeBrief.create({
                    data: {
                        seriesId,
                        outlineId: outline.id,
                        episodeNumber: ep.episodeNumber + startEpisodeNumber,
                        title: ep.title,
                        synopsis: ep.synopsis,
                        goal: ep.goal,
                        hook: ep.hook,
                        cliffhanger: ep.cliffhanger,
                        focusCharacters: JSON.stringify(ep.focusCharacters),
                        status: "draft",
                        splitSource: "auto-split",
                        splitMethod: "ai",
                        splitConfidence: ep.confidence,
                    },
                });
            })
        );

        return successResponse({
            briefs: createdBriefs,
            totalWords: splitResult.totalWords,
            avgWordsPerEpisode: splitResult.avgWordsPerEpisode,
        }, 201);
    } catch (error) {
        return handleApiError(error, "auto-split story");
    }
}
