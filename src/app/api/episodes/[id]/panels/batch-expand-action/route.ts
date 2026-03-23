import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import {
    handleApiError,
    successResponse,
    badRequestResponse,
    getRouteParams
} from "@/lib/api/utils";
import { AsyncTaskType } from "@prisma/client";
import { z } from "zod";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

const batchExpandActionSchema = z.object({
    panelIds: z.array(z.string()).min(1, "至少选择一个分镜"),
});

// POST /api/episodes/[id]/panels/batch-expand-action
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: episodeId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const validation = batchExpandActionSchema.safeParse(body);

        if (!validation.success) {
            return badRequestResponse(validation.error.errors[0].message);
        }

        const { panelIds } = validation.data;

        // Verify all panels exist and belong to this episode
        const panels = await prisma.panel.findMany({
            where: {
                id: { in: panelIds },
                episodeId: episodeId,
            },
            select: { id: true, order: true }
        });

        if (panels.length !== panelIds.length) {
            return badRequestResponse("部分分镜不存在或不属于该剧集");
        }

        // Create async tasks for each panel
        const tasks = await Promise.all(
            panelIds.map(panelId =>
                prisma.asyncTask.create({
                    data: {
                        episodeId,
                        panelId,
                        type: AsyncTaskType.EXPAND_ACTION,
                        status: "PENDING",
                        metadata: "{}",
                    }
                })
            )
        );

        // Trigger processing (fire-and-forget)
        (async () => {
            try {
                const { processExpandActionTask } = await import("@/lib/tasks/handlers/expandActionQueue");
                await Promise.all(tasks.map(t => processExpandActionTask(t.id)));
            } catch (err) {
                console.error(`[AsyncTrigger] Failed to process batch expand action tasks:`, err);
            }
        })();

        return successResponse({
            message: `已创建 ${tasks.length} 个细节增强任务`,
            taskCount: tasks.length,
            taskIds: tasks.map(t => t.id),
        }, 202);

    } catch (error) {
        return handleApiError(error, "batch expand action");
    }
}
