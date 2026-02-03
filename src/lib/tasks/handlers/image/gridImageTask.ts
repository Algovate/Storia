import prisma from "@/lib/infra/db";
import type { AsyncTask } from "@prisma/client";
import { generateGridAction } from "@/lib/cli/actions/generateGrid";
import type { GridLayoutOption } from "@/lib/image/keyframeGrid";
import { logger } from "@/lib/infra/logger";

/**
 * Metadata structure for grid image generation tasks
 */
export interface GridImageTaskMetadata {
    subType: 'GRID_IMAGE';
    panelId: string;
    layout?: GridLayoutOption;
    prependBlackFrame?: boolean;
    imageGenModel?: string;
    logApiCalls?: boolean;
    batchId?: string;
    generationIndex?: number;
    [key: string]: unknown;
}

/**
 * Process grid image generation task
 * 
 * This handler generates a shot timeline grid image for a panel asynchronously.
 * It loads the necessary panel and episode data, calls the grid generation logic,
 * and updates the database with the result.
 * 
 * @param task - The async task record
 * @param metadata - Task metadata containing generation parameters
 * @returns Task result with status and optional error
 */
export async function processGridImageTask(
    task: AsyncTask,
    metadata: GridImageTaskMetadata
): Promise<{ taskId: string; status: string; error?: string; updated?: boolean; resultUrl?: string }> {
    const { panelId, layout, prependBlackFrame, imageGenModel, logApiCalls = false } = metadata;

    logger.info('[processGridImageTask] Starting grid image generation', {
        taskId: task.id,
        panelId,
        layout,
        prependBlackFrame
    });

    try {
        // Load panel with all required relations
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: {
                scene: {
                    include: {
                        episodeLocation: true,
                        referenceImage: true,
                        items: true,
                    }
                },
                items: true,
            }
        });

        if (!panel) {
            throw new Error(`Panel not found: ${panelId}`);
        }

        // Load episode with characters and series
        const episode = await prisma.episode.findUnique({
            where: { id: panel.episodeId },
            include: {
                characters: {
                    include: {
                        defaultForm: true,
                        seriesCharacter: true,
                    }
                },
                series: true,
            }
        });

        if (!episode) {
            throw new Error(`Episode not found: ${panel.episodeId}`);
        }

        // Check if we have a shot timeline plan
        if (!panel.shotTimelinePlanJson) {
            throw new Error('No shot timeline plan found. Please generate shot timeline first.');
        }

        // Parse the shot timeline plan
        let plan;
        try {
            plan = JSON.parse(panel.shotTimelinePlanJson);
        } catch (error) {
            throw new Error(`Failed to parse shot timeline plan: ${error instanceof Error ? error.message : String(error)}`);
        }

        if (!plan.phases || plan.phases.length === 0) {
            throw new Error('Shot timeline plan has no phases');
        }

        // Update progress to indicate generation started
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { progress: 10 }
        });

        // Generate grid image using the existing action
        const result = await generateGridAction(
            panel as any, // Type assertion needed due to Prisma include complexity
            episode as any,
            plan,
            false, // dryRun = false
            imageGenModel,
            logApiCalls,
            prependBlackFrame ?? false,
            layout
        );

        // Update progress
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { progress: 90 }
        });

        // Check if generation was successful
        if (!result.success || !result.output) {
            throw new Error(result.error || 'Grid generation failed: no output returned');
        }

        const output = result.output as any;
        if (!output.imageUrl) {
            throw new Error('Grid generation failed: no image URL returned');
        }

        const imageUrl = output.imageUrl as string;

        // Update task status to succeeded
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "SUCCEEDED",
                progress: 100,
                resultUrl: imageUrl,
            },
        });

        logger.info('[processGridImageTask] Grid image generation succeeded', {
            taskId: task.id,
            panelId,
            imageUrl
        });

        // Emit WebSocket event for real-time update
        try {
            const { emitTaskComplete } = await import("@/lib/ws");
            emitTaskComplete({
                taskId: task.id,
                episodeId: task.episodeId,
                panelId: task.panelId,
                status: "SUCCEEDED",
                resultUrl: imageUrl,
            });
        } catch (wsError) {
            // Log but don't fail if WebSocket notification fails
            logger.warn('[processGridImageTask] Failed to emit WebSocket event', {
                taskId: task.id,
                error: wsError instanceof Error ? wsError.message : String(wsError)
            });
        }

        return {
            taskId: task.id,
            status: "SUCCEEDED",
            resultUrl: imageUrl,
            updated: true,
        };

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Grid image generation failed";

        logger.error('[processGridImageTask] Grid image generation failed', {
            taskId: task.id,
            panelId,
            error: errorMessage
        });

        // Update task status to failed
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "FAILED",
                error: errorMessage,
            },
        });

        // Emit WebSocket event for failure
        try {
            const { emitTaskComplete } = await import("@/lib/ws");
            emitTaskComplete({
                taskId: task.id,
                episodeId: task.episodeId,
                panelId: task.panelId,
                status: "FAILED",
                error: errorMessage,
            });
        } catch {
            // Ignore WebSocket errors
        }

        return {
            taskId: task.id,
            status: "FAILED",
            error: errorMessage,
            updated: true,
        };
    }
}
