import { NextRequest, NextResponse } from "next/server";
import { isAudioEnabled } from "@/lib/config/server";
import { z } from "zod";
import prisma from "@/lib/infra/db";
import { AsyncTaskType, AsyncTaskStatus } from "@prisma/client";
import { emitTaskUpdate } from "@/lib/ws";
import { handleApiError, successResponse, getEpisodeId } from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

const requestSchema = z.object({
    panelId: z.string(),
    trackIds: z.array(z.string()).optional(), // Optional: only generate specific tracks
    forceRegenerate: z.boolean().default(false),
});

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        // Check if audio features are enabled
        const audioEnabled = await isAudioEnabled();
        if (!audioEnabled) {
            return successResponse({ error: "音频服务暂未开启，请联系管理员启用该功能" }, 403);
        }

        const episodeId = await getEpisodeId(params);
        
        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const { panelId, trackIds, forceRegenerate } = requestSchema.parse(body);

        console.log(`[Audio API] Queuing audio generation for panel ${panelId} (force: ${forceRegenerate}, tracks: ${trackIds?.length})`);

        // Create AsyncTask
        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                panelId,
                type: AsyncTaskType.AUDIO_GENERATION,
                status: AsyncTaskStatus.PENDING,
                progress: 0,
                metadata: JSON.stringify({
                    trackIds,
                    forceRegenerate,
                })
            }
        });

        // Emit initial update so client knows a task started
        emitTaskUpdate({
            episodeId,
            taskId: task.id,
            panelId,
            status: AsyncTaskStatus.PENDING,
            progress: 0,
        });

        return successResponse({
            success: true,
            taskId: task.id,
            message: "Audio generation task queued"
        }, 202);

    } catch (error) {
        return handleApiError(error, "generate audio");
    }
}
