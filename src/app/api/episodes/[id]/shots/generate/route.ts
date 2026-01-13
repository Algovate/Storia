import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getEpisodeId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
import { z } from "zod";
import { AsyncTaskStatus, AsyncTaskType } from "@prisma/client";
import { emitTaskComplete, emitTaskUpdate } from "@/lib/socket";

// =============================================================================
// Schema
// =============================================================================

const generateShotSchema = z.object({
    panelId: z.string().optional(),
    panelIds: z.array(z.string()).optional(),
    model: z.enum([
        'local-ffmpeg',
        'volcengine-seedance',
        'volcengine-seedance-1-5-pro',
        'volcengine-seedance-pro-fast',
        'sora2',
        'gptproto-sora2',
        'gptproto-sora2-pro',
        'gptproto-sora2-official',
        'gptproto-sora2-pro-official',
        'gptproto-sora2-v3',
        'gptproto-sora2-pro-v3',
        'gptproto-sora2-reverse',
        'gptproto-sora2-pro-reverse',
    ]).optional(),
    skipInference: z.boolean().optional(),
    dryRun: z.boolean().optional(),
}).refine(data => data.panelId || (data.panelIds && data.panelIds.length > 0), {
    message: "Either panelId or panelIds must be provided",
});

// =============================================================================
// POST /api/episodes/[id]/shots/generate
// =============================================================================

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const body = await request.json();
        const { panelId, panelIds, model, skipInference, dryRun } = generateShotSchema.parse(body);

        // Get panel IDs to process
        const targetPanelIds = panelIds || (panelId ? [panelId] : []);

        // Fetch panels with episode validation
        const panels = await prisma.panel.findMany({
            where: {
                id: { in: targetPanelIds },
                episodeId,
            },
            orderBy: { order: 'asc' },
        });

        if (panels.length === 0) {
            return notFoundResponse("Panels");
        }

        // Validate all panels have images
        const panelsWithoutImages = panels.filter(p => !p.imageUrl);
        if (panelsWithoutImages.length > 0) {
            return badRequestResponse(
                `Panels without images: ${panelsWithoutImages.map(p => p.order).join(', ')}`
            );
        }

        // Get episode's configured video model as default
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: { videoModel: true }
        });
        const selectedModel = model || episode?.videoModel || 'local-ffmpeg';

        // Create batch identifier for grouping child tasks
        const { generateBatchId } = await import("@/lib/taskHandlers/batchUtils");
        const batchId = panels.length > 0 ? generateBatchId() : null;

        if (dryRun) {
            const { prepareVideoGenerationContext } = await import("@/lib/video/contextBuilder");
            const dryRunResults = [];

            for (const panel of panels) {
                try {
                    const context = await prepareVideoGenerationContext(panel.id, selectedModel);
                    dryRunResults.push({
                        panelId: panel.id,
                        ...context
                    });
                } catch (e: any) {
                    console.error("Dry run failed for panel", panel.id, e);
                    dryRunResults.push({
                        panelId: panel.id,
                        error: e.message || "Unknown error"
                    });
                }
            }

            return successResponse({
                dryRun: true,
                results: dryRunResults
            });
        }

        let tasks: any[] = [];
        if (panels.length > 0) {
            const createdTasks = await prisma.$transaction(
                panels.map(panel => prisma.asyncTask.create({
                    data: {
                        episodeId,
                        panelId: panel.id,
                        type: AsyncTaskType.VIDEO_GENERATION,
                        status: AsyncTaskStatus.PENDING,
                        model: selectedModel,
                        metadata: JSON.stringify({
                            batchId,
                            model: selectedModel,
                            skipInference,
                            total: panels.length
                        })
                    }
                }))
            );
            tasks = createdTasks;
        }

        return successResponse({
            batchId,
            queued: panels.length,
            tasks: tasks,
            message: `Queued ${panels.length} videos using ${selectedModel}`,
        });

    } catch (error) {
        return handleApiError(error, "generate shots");
    }
}
