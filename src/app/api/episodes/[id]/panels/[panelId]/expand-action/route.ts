import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import {
    handleApiError,
    notFoundResponse
} from "@/lib/api/utils";
import { AsyncTaskType } from "@prisma/client";
import { requireEpisodeOwnership } from "@/lib/auth/utils";


// POST /api/episodes/[id]/panels/[panelId]/expand-action
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await params;
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        // 1. Verify Panel Exists
        const panel = await prisma.panel.findFirst({
            where: { id: panelId, episodeId },
        });

        if (!panel) {
            return notFoundResponse("Panel");
        }

        // 2. Create Async Task
        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                panelId,
                type: AsyncTaskType.EXPAND_ACTION,
                status: "PENDING",
            }
        });

        // 3. Trigger processing (fire-and-forget)
        // We import dynamically to avoid circular deps or server startup issues
        // Note: In serverless, this might be cut off, but for standard Next.js API it usually works.
        // For production robustness, a real queue worker is better.
        (async () => {
            try {
                const { processExpandActionTask } = await import("@/lib/tasks/handlers/expandActionQueue");
                await processExpandActionTask(task.id);
            } catch (err) {
                console.error(`[AsyncTrigger] Failed to process expand action task ${task.id}:`, err);
            }
        })();

        // 4. Return Accepted response with Task ID
        return new Response(JSON.stringify({
            message: "Task accepted",
            taskId: task.id
        }), {
            status: 202,
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (error) {
        return handleApiError(error, "expand action");
    }
}
