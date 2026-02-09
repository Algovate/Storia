import { NextRequest, NextResponse } from "next/server";
import { isAudioEnabled } from "@/lib/config/server";
import { z } from "zod";
import prisma from "@/lib/infra/db";
import { AsyncTaskType, AsyncTaskStatus } from "@prisma/client";
import { emitTaskUpdate } from "@/lib/ws";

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
            return NextResponse.json(
                { error: "音频服务暂未开启，请联系管理员启用该功能" },
                { status: 403 }
            );
        }

        const resolvedParams = await params;
        const episodeId = resolvedParams.id;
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
                    // If we wanted to support SFX here, we'd add generateSfx property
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

        return NextResponse.json({
            success: true,
            taskId: task.id,
            message: "Audio generation task queued"
        }, { status: 202 });

    } catch (error) {
        console.error("[Audio Generation API] Error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to generate audio" },
            { status: 500 }
        );
    }
}
