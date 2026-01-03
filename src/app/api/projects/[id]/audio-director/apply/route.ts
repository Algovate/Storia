import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse, badRequestResponse } from "@/lib/apiUtils";
import { AsyncTaskType } from "@prisma/client";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";

// POST /api/projects/[id]/audio-director/apply
// Re-apply the stored audio director plan to panel sound design.
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        await request.json().catch(() => ({}));
        const projectId = await getProjectId(params);

        const project = await prisma.project.findUnique({
            where: { id: projectId },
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

        if (!project?.audioDirectorPlan) {
            return badRequestResponse("Audio director plan not found");
        }

        let plan: AudioDirectorPlan | null = null;
        try {
            plan = JSON.parse(project.audioDirectorPlan) as AudioDirectorPlan;
        } catch {
            return badRequestResponse("Invalid audio director plan");
        }

        if (!plan?.segments?.length) {
            return badRequestResponse("Audio director plan has no segments");
        }

        const task = await prisma.asyncTask.create({
            data: {
                projectId,
                type: AsyncTaskType.AUDIO_DIRECTOR_APPLY,
                status: "PENDING",
                metadata: JSON.stringify({
                    segments: plan.segments.length,
                    panelCount: project.panels.length,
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
