import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import {
    getEpisodeId,
    handleApiError,
    successResponse,
    notFoundResponse,
    errorResponse,
} from "@/lib/api/utils";
import { AsyncTaskType } from "@prisma/client";

// Helper to parse production locks
interface ProductionLocks {
    imageGenModel?: string;
    videoModel?: string;
    imageResolution?: string;
    highFidelityMode?: boolean;
    thresholds?: {
        similarity?: number;
        color?: number;
        continuity?: number;
    };
    defaultAspectRatio?: string;
}

function parseProductionLocks(raw: string | null | undefined): ProductionLocks | null {
    if (!raw) return null;
    try {
        return JSON.parse(raw) as ProductionLocks;
    } catch {
        return null;
    }
}

// POST /api/episodes/[id]/sync-series
// Purpose: sync series-level characters AND baseline settings into a episode (episode) without overwriting local edits.
export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }
        if (!episode.seriesId) {
            return errorResponse("Episode is not linked to a series", 400);
        }

        // Create Async Task for series sync
        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.SERIES_SYNC,
                status: "PENDING",
                metadata: JSON.stringify({}),
            }
        });

        return successResponse({
            taskId: task.id,
            message: "Series sync task queued"
        }, 202);
    } catch (error) {
        return handleApiError(error, "sync series assets");
    }
}
