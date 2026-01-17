import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { getEpisodeId, handleApiError, successResponse, badRequestResponse } from "@/lib/api/utils";
import { AsyncTaskType } from "@prisma/client";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";

// POST /api/episodes/[id]/audio-director/apply
// Re-apply the stored audio director plan to panel sound design.
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        await request.json().catch(() => ({}));
        const episodeId = await getEpisodeId(params);

        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: {
                audioDirectorPlan: true,
                panels: {
                    orderBy: { order: "asc" },
                    select: {
                        id: true,
                    },
                },
            },
        });

        if (!episode?.audioDirectorPlan) {
            return badRequestResponse("Audio director plan not found");
        }

        let plan: AudioDirectorPlan | null = null;
        try {
            plan = JSON.parse(episode.audioDirectorPlan) as AudioDirectorPlan;
        } catch {
            return badRequestResponse("Invalid audio director plan");
        }

        if (!plan?.segments?.length) {
            return badRequestResponse("Audio director plan has no segments");
        }

        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.AUDIO_DIRECTOR_APPLY,
                status: "PENDING",
                metadata: JSON.stringify({
                    segments: plan.segments.length,
                    panelCount: episode.panels.length,
                    lastProcessedIndex: 0,
                    updatedCount: 0,
                }),
            },
        });

        return successResponse({
            taskId: task.id,
            status: task.status,
        });
    } catch (error) {
        return handleApiError(error, "apply audio director plan");
    }
}
