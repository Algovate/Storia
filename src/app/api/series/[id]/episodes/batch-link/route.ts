import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";

const batchLinkSchema = z.object({
    episodeIds: z.array(z.string().min(1)).min(1, "At least one episode ID required"),
    autoAssignNumbers: z.boolean().optional().default(true),
});

/**
 * POST /api/series/[id]/episodes/batch-link
 * Batch link multiple episodes to a series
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
            include: {
                episodes: {
                    select: { episodeNumber: true },
                    orderBy: { episodeNumber: "desc" },
                },
            },
        });

        if (!series) {
            return errorResponse("Series not found", 404);
        }

        const body = await request.json();
        const data = batchLinkSchema.parse(body);

        // Fetch all episodes to link
        const episodes = await prisma.episode.findMany({
            where: {
                id: { in: data.episodeIds },
            },
        });

        if (episodes.length === 0) {
            return errorResponse("No valid episodes found", 400);
        }

        const linked: Array<{ episodeId: string; episodeNumber: number }> = [];
        const failed: Array<{ episodeId: string; error: string }> = [];

        // Find the highest episode number in the series
        let nextEpisodeNumber = 1;
        if (series.episodes.length > 0 && series.episodes[0].episodeNumber) {
            nextEpisodeNumber = series.episodes[0].episodeNumber + 1;
        }

        for (const episode of episodes) {
            // Check if episode is already linked to another series
            if (episode.seriesId && episode.seriesId !== seriesId) {
                failed.push({
                    episodeId: episode.id,
                    error: `Already linked to another series`,
                });
                continue;
            }

            // Check if episode is already linked to this series
            if (episode.seriesId === seriesId) {
                failed.push({
                    episodeId: episode.id,
                    error: `Already linked to this series`,
                });
                continue;
            }

            try {
                // Determine episode number
                const episodeNumber = data.autoAssignNumbers
                    ? nextEpisodeNumber++
                    : episode.episodeNumber || nextEpisodeNumber++;

                // Check for episode number conflicts
                const conflict = await prisma.episode.findFirst({
                    where: {
                        seriesId,
                        episodeNumber,
                        NOT: { id: episode.id },
                    },
                });

                if (conflict) {
                    failed.push({
                        episodeId: episode.id,
                        error: `Episode number ${episodeNumber} already exists in this series`,
                    });
                    continue;
                }

                // Update episode with series link
                await prisma.episode.update({
                    where: { id: episode.id },
                    data: {
                        seriesId,
                        episodeNumber,
                    },
                });

                linked.push({
                    episodeId: episode.id,
                    episodeNumber,
                });
            } catch (error) {
                failed.push({
                    episodeId: episode.id,
                    error: error instanceof Error ? error.message : "Unknown error",
                });
            }
        }

        return successResponse({
            linked,
            failed,
            summary: {
                total: data.episodeIds.length,
                linked: linked.length,
                failed: failed.length,
            },
        }, 200);
    } catch (error) {
        return handleApiError(error, "batch link episodes");
    }
}
