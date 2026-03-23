import { NextRequest, NextResponse } from "next/server";
import { isAudioEnabled } from "@/lib/config/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, getEpisodeId, badRequestResponse } from "@/lib/api/utils";
import { AsyncTaskType } from "@prisma/client";
import { analyzePanelsSynchronously } from "@/lib/audio/soundDesignAnalysis";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import { z } from "zod";

const analyzeSchema = z.object({
    panelId: z.string().optional(),
    panelIds: z.array(z.string()).optional(),
});

const ASYNC_THRESHOLD = 20;

// POST /api/episodes/[id]/sound-design/analyze
// Analyzes panel(s) and generates sound design suggestions
// Uses conditional async execution: ≤20 panels = sync, >20 = async task
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        // Check if audio features are enabled
        const audioEnabled = await isAudioEnabled();
        if (!audioEnabled) {
            return successResponse({ error: "音频功能已禁用，请联系管理员" }, 403);
        }

        const episodeId = await getEpisodeId(params);
        
        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const { panelId, panelIds } = analyzeSchema.parse(body);

        // Get episode with characters and scenes
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                characters: true,
                panels: {
                    include: {
                        scene: true,
                    },
                    orderBy: { order: "asc" },
                },
            },
        });

        if (!episode) {
            return badRequestResponse("Episode not found");
        }

        // Determine which panels to analyze
        const targetPanels = filterTargetPanels(episode.panels, panelId, panelIds);

        if (targetPanels.length === 0) {
            return badRequestResponse("No panels found to analyze");
        }

        // Small batch: execute synchronously
        if (targetPanels.length <= ASYNC_THRESHOLD) {
            const result = await analyzePanelsSynchronously(
                targetPanels,
                episode.characters,
                episode
            );
            return successResponse(result);
        }

        // Large batch: create async task
        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.SOUND_DESIGN_ANALYSIS,
                status: "PENDING",
                metadata: JSON.stringify({ panelIds: targetPanels.map((p: { id: string }) => p.id) }),
            },
        });

        return successResponse(
            {
                taskId: task.id,
                message: `音效分析任务已排队（${targetPanels.length} 个分镜）`,
            },
            202
        );
    } catch (error) {
        return handleApiError(error, "analyze sound design");
    }
}

/**
 * Filter panels based on provided IDs
 */
function filterTargetPanels<T extends { id: string }>(
    panels: T[],
    panelId?: string,
    panelIds?: string[]
): T[] {
    if (panelId) {
        return panels.filter((p) => p.id === panelId);
    }
    if (panelIds && panelIds.length > 0) {
        return panels.filter((p) => panelIds.includes(p.id));
    }
    return panels;
}
