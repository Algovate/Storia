import type { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import {
    getEpisodeId,
    handleApiError,
    successResponse,
    notFoundResponse,
} from "@/lib/api/utils";
import { AsyncTaskType } from "@prisma/client";
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";

const parseStorySchema = z.object({
    rawText: z.string().min(10, "故事内容至少需要10个字符"),
    detailLevel: z.enum(["low", "medium", "high"]).optional(),
    editingBuffer: z.number().min(1.0).max(3.0).optional(),
    videoMode: z.enum(["dialogue", "narrative"]).optional(),
});

// POST /api/episodes/[id]/story/parse - Parse story and create scenes/panels (Async)
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const body = await request.json();
        const { rawText, detailLevel, editingBuffer, videoMode } = parseStorySchema.parse(body);

        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Persist selected mode to episode so UI record/display stays consistent.
        if (videoMode && episode.videoMode !== videoMode) {
            await prisma.episode.update({
                where: { id: episodeId },
                data: { videoMode },
            });
        }

        // Determine parameters from episode settings
        const narrationPreference = (episode.narrationPreference === "auto" ||
            episode.narrationPreference === "low" ||
            episode.narrationPreference === "none")
            ? episode.narrationPreference as "auto" | "low" | "none"
            : "auto";

        const targetDuration = episode.targetDuration || EPISODE_DEFAULTS.targetDuration;
        const panelCountRange = episode.sandiaoMode && episode.representationType === "comic"
            ? { min: 9, max: 12 }
            : undefined;

        // Create Async Task
        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.STORY_PARSING,
                status: "PENDING",
                metadata: JSON.stringify({
                    rawText,
                    detailLevel: detailLevel || "medium",
                    narrationPreference,
                    videoMode: videoMode || episode.videoMode || "narrative",
                    targetDuration,
                    panelCountRange,
                    editingBuffer: editingBuffer || 1.0,
                }),
            }
        });

        return successResponse({
            taskId: task.id,
            message: "Story parsing task queued",
        }, 202);

    } catch (error) {
        return handleApiError(error, "parse story");
    }
}
