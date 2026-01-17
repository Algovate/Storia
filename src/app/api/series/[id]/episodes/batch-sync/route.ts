import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";
import { AsyncTaskType } from "@prisma/client";

const batchSyncSchema = z.object({
    episodeIds: z.array(z.string().min(1)).min(1, "At least one episode ID required"),
});

/**
 * POST /api/series/[id]/episodes/batch-sync
 * Batch create async sync tasks for multiple episodes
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
        });

        if (!series) {
            return errorResponse("Series not found", 404);
        }

        const body = await request.json();
        const data = batchSyncSchema.parse(body);

        // Fetch episodes to verify they exist and belong to this series
        const episodes = await prisma.episode.findMany({
            where: {
                id: { in: data.episodeIds },
            },
        });

        if (episodes.length === 0) {
            return errorResponse("No valid episodes found", 400);
        }

        // Filter out episodes not linked to this series
        const validEpisodes = episodes.filter(ep => ep.seriesId === seriesId);

        if (validEpisodes.length === 0) {
            return errorResponse("None of the episodes are linked to this series", 400);
        }

        const tasks: Array<{ episodeId: string; taskId: string }> = [];
        const failed: Array<{ episodeId: string; error: string }> = [];

        // Create async tasks for each episode
        for (const episode of validEpisodes) {
            try {
                const task = await prisma.asyncTask.create({
                    data: {
                        episodeId: episode.id,
                        type: AsyncTaskType.SERIES_SYNC,
                        status: "PENDING",
                        metadata: JSON.stringify({}),
                    },
                });

                tasks.push({
                    episodeId: episode.id,
                    taskId: task.id,
                });
            } catch (error) {
                failed.push({
                    episodeId: episode.id,
                    error: error instanceof Error ? error.message : "Unknown error",
                });
            }
        }

        return successResponse({
            tasks,
            failed,
            summary: {
                total: validEpisodes.length,
                queued: tasks.length,
                failed: failed.length,
            },
            message: `${tasks.length} sync task(s) queued`,
        }, 202);
    } catch (error) {
        return handleApiError(error, "batch sync episodes");
    }
}
