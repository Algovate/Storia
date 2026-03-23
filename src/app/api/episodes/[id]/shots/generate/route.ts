import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { getEpisodeId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/api/utils";
import { z } from "zod";
import { AsyncTaskStatus, AsyncTaskType } from "@prisma/client";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

// =============================================================================
// Schema
// =============================================================================

const generateShotSchema = z.object({
    panelId: z.string().optional(),
    panelIds: z.array(z.string()).optional(),
    model: z.string().optional().nullable(),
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

        // Security: Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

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

        // Validate all panels have images (unless dryRun)
        const panelsWithoutImages = panels.filter(p => !p.imageUrl);
        if (panelsWithoutImages.length > 0 && !dryRun) {
            const message = `Panels without images: ${panelsWithoutImages.map(p => p.order).join(', ')}`;
            console.error(`[Shot Generation] Validation failed: ${message}`, { episodeId, targetPanelIds });
            return badRequestResponse(message + " ");
        }

        // Get episode's configured video model as default
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: { videoModel: true }
        });

        const { DEFAULT_VIDEO_MODEL } = await import("@/lib/config/constants");

        // Helper to determine model for each panel
        // Priority: API param > Panel.videoModel > Episode.videoModel > default
        const getModelForPanel = (panel: typeof panels[0]) => {
            return model || panel.videoModel || episode?.videoModel || DEFAULT_VIDEO_MODEL;
        };

        // Create batch identifier for grouping child tasks
        const { generateBatchId } = await import("@/lib/tasks/handlers/batchUtils");
        const batchId = panels.length > 0 ? generateBatchId() : null;

        if (dryRun) {
            const { prepareVideoGenerationContext } = await import("@/lib/video/contextBuilder");
            const dryRunResults = [];

            // Get episode metadata for dry run display
            const episodeData = await prisma.episode.findUnique({
                where: { id: episodeId },
                select: {
                    name: true,
                    panels: { select: { id: true } }
                }
            });

            for (const panel of panels) {
                const panelModel = getModelForPanel(panel);
                try {
                    const context = await prepareVideoGenerationContext(panel.id, panelModel, skipInference);
                    dryRunResults.push({
                        panelId: panel.id,
                        ...context,
                        model: panelModel, // Override context.model if present
                        // Enrich with episode-level metadata
                        metadata: {
                            ...context.metadata,
                            episodeTitle: episodeData?.name,
                            totalPanels: episodeData?.panels.length,
                        }
                    });
                } catch (e: any) {
                    console.error("Dry run failed for panel", panel.id, e);
                    dryRunResults.push({
                        panelId: panel.id,
                        error: e.message || "Unknown error",
                        model: panelModel,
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
                panels.map(panel => {
                    const panelModel = getModelForPanel(panel);
                    return prisma.asyncTask.create({
                        data: {
                            episodeId,
                            panelId: panel.id,
                            type: AsyncTaskType.VIDEO_GENERATION,
                            status: AsyncTaskStatus.PENDING,
                            model: panelModel,
                            metadata: JSON.stringify({
                                batchId,
                                model: panelModel,
                                skipInference,
                                total: panels.length
                            })
                        }
                    });
                })
            );
            tasks = createdTasks;
        }

        // Collect unique models used
        const modelsUsed = [...new Set(panels.map(p => getModelForPanel(p)))];
        const modelMessage = modelsUsed.length === 1
            ? `using ${modelsUsed[0]}`
            : `using models: ${modelsUsed.join(', ')}`;

        return successResponse({
            batchId,
            queued: panels.length,
            tasks: tasks,
            message: `Queued ${panels.length} videos ${modelMessage}`,
        });

    } catch (error) {
        console.error("[Shot Generation] Unexpected error:", error);
        return handleApiError(error, "generate shots");
    }
}
