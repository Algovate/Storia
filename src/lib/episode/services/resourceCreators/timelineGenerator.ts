/**
 * Batch Shot Timeline Generator
 * 
 * Generates shot timelines for multiple panels using the unified generateShotTimelinePlan function.
 * This ensures all shot timelines use the same high-quality generation path.
 * 
 * Key features:
 * - Filters and validates panels before generation
 * - Handles previous panel context automatically
 * - Provides detailed error reporting
 * - Supports concurrent generation with configurable limits
 */

import type { Prisma } from "@prisma/client";
import { generateShotTimelinePlan, generateShotTimelinePlansBatch } from "@/lib/ai/shotTimelinePlanner";
import { formatShotTimeline } from "@/lib/video/shotTimelineFormatter";
import { getSceneLocationSetting } from "@/lib/scene/utils";
import type { ShotTimelinePlan } from "@/types/keyframes";
import { logger } from "@/lib/infra/logger";
import prisma from "@/lib/infra/db";

/**
 * Default concurrency limit for batch timeline generation
 */
const DEFAULT_CONCURRENCY = 3;

/**
 * Maximum number of detailed error messages to log
 */
const MAX_DETAILED_ERRORS = 5;

export interface PanelTimelineInput {
    id: string;
    action: string;
    sceneId: string;
    emotion?: string | null;
    cameraMotion?: string | null;
    cameraType?: string | null;
    focalLength?: string | null;
    startFrameDescription?: string | null;
    dialogue?: string | null;
    targetVideoDuration?: number | null;
    scene?: {
        episodeLocation?: {
            setting?: string | null;
        } | null;
    } | null;
}

/**
 * Panel data structure for filtering and validation
 */
export interface PanelForTimelineGeneration {
    id: string;
    order: number;
    sceneId: string | null;
    action: string;
    emotion?: string | null;
    cameraMotion?: string | null;
    cameraType?: string | null;
    focalLength?: string | null;
    startFrameDescription?: string | null;
    dialogue?: string | null;
    targetVideoDuration?: number | null;
}

export interface PanelTimelineResult {
    panelId: string;
    plan: ShotTimelinePlan;
    formattedTimeline: string;
}

export interface GenerateTimelinesOptions {
    model?: string;
    dryRun?: boolean;
    concurrency?: number; // Max concurrent requests (default: DEFAULT_CONCURRENCY)
    onProgress?: (completed: number, total: number) => void;
}

/**
 * Build input for generateShotTimelinePlan from panel data
 * 
 * @param panel - Panel data to build input from
 * @param previousPanel - Previous panel for context (optional)
 * @param options - Generation options
 * @returns Input object for generateShotTimelinePlan
 */
function buildTimelineInput(
    panel: PanelTimelineInput,
    previousPanel: PanelTimelineInput | undefined,
    options: { model?: string; dryRun?: boolean }
): Parameters<typeof generateShotTimelinePlan>[0] {
    const DEFAULT_DURATION = 10;
    const DEFAULT_TRANSITION = "cut" as const;

    return {
        action: panel.action || "",
        sceneDescription: getSceneLocationSetting(panel.scene) || null,
        emotion: panel.emotion || null,
        mood: null, // Can be extracted from scene if needed
        cameraMotion: panel.cameraMotion || null,
        cameraType: panel.cameraType || null,
        focalLength: panel.focalLength ?? null,
        startFrameDescription: panel.startFrameDescription ?? null,
        dialogue: panel.dialogue || null,
        narration: null,
        duration: panel.targetVideoDuration ?? DEFAULT_DURATION,
        previousPanelContext: previousPanel
            ? {
                action: previousPanel.action,
                emotion: previousPanel.emotion || null,
                cameraMotion: previousPanel.cameraMotion || null,
                transitionType: DEFAULT_TRANSITION,
            }
            : null,
        dryRun: options.dryRun,
        model: options.model,
    };
}

/**
 * Generate shot timelines for multiple panels
 * 
 * Processes panels in batches to control concurrency. Panels are automatically
 * sorted by order to ensure proper previous panel context.
 * 
 * @param panels - Array of panel data to generate timelines for (must be sorted by order)
 * @param options - Generation options
 * @param options.model - Optional AI model override
 * @param options.dryRun - If true, returns mock data without AI calls
 * @param options.concurrency - Max concurrent AI requests (default: DEFAULT_CONCURRENCY)
 * @param options.onProgress - Optional progress callback (completed, total)
 * @returns Map of panel ID to timeline result (only successful generations)
 */

/**
 * Generate shot timelines for multiple panels
 * 
 * Processes panels in batches to control concurrency and reduce AI calls.
 * 
 * @param panels - Array of panel data to generate timelines for (must be sorted by order)
 * @param options - Generation options
 * @param options.model - Optional AI model override
 * @param options.dryRun - If true, returns mock data without AI calls
 * @param options.concurrency - Max concurrent AI requests (default: DEFAULT_CONCURRENCY)
 * @param options.onProgress - Optional progress callback (completed, total)
 * @returns Map of panel ID to timeline result (only successful generations)
 */
export async function generateShotTimelinesForPanels(
    panels: PanelTimelineInput[],
    options: GenerateTimelinesOptions = {}
): Promise<Map<string, PanelTimelineResult>> {
    const {
        model,
        dryRun = false,
        concurrency = DEFAULT_CONCURRENCY,
        onProgress,
    } = options;

    if (panels.length === 0) {
        return new Map();
    }

    const results = new Map<string, PanelTimelineResult>();
    const errors: Array<{ panelId: string; order?: number; action?: string; sceneId?: string; error: string; stack?: string }> = [];

    // Batch size for AI calls (group multiple panels into one prompt)
    const AI_BATCH_SIZE = 5;

    // Split panels into batches for AI processing
    const panelBatches: PanelTimelineInput[][] = [];
    for (let i = 0; i < panels.length; i += AI_BATCH_SIZE) {
        panelBatches.push(panels.slice(i, i + AI_BATCH_SIZE));
    }

    logger.info(`[TimelineGenerator] Starting batch generation for ${panels.length} panels (${panelBatches.length} AI calls, concurrency: ${concurrency})`);

    // Process AI batches with concurrency
    for (let i = 0; i < panelBatches.length; i += concurrency) {
        const concurrentBatches = panelBatches.slice(i, i + concurrency);

        const batchPromises = concurrentBatches.map(async (currentBatch) => {
            try {
                // Build inputs for this batch
                const inputs = currentBatch.map((panel, idx) => {
                    // Find global index to determine previous panel context
                    // Note: currentBatch is a slice of panels, which we assume are sorted by order
                    // Since we simply sliced basic array, looking at index-1 in currentBatch is NOT sufficient if it's the first item of batch
                    // We need to look at the original 'panels' array for true context.
                    const distinctPanelIndex = panels.findIndex(p => p.id === panel.id);
                    const previousPanel = distinctPanelIndex > 0 ? panels[distinctPanelIndex - 1] : undefined;
                    return buildTimelineInput(panel, previousPanel, { model, dryRun });
                });

                // Call batch generation
                const batchPlans = await generateShotTimelinePlansBatch(inputs);

                // Process results
                currentBatch.forEach((panel, batchIndex) => {
                    const plan = batchPlans.get(batchIndex);

                    if (!plan) {
                        // This specific panel failed in the batch
                        const err = new Error("AI did not return a plan for this panel in the batch response");
                        errors.push({
                            panelId: panel.id,
                            action: panel.action,
                            sceneId: panel.sceneId,
                            error: err.message
                        });
                        return;
                    }

                    try {
                        const formattedTimeline = formatShotTimeline(plan.phases);
                        if (!formattedTimeline || formattedTimeline.trim().length === 0) {
                            throw new Error(`Formatted timeline is empty for panel ${panel.id}`);
                        }

                        // Success
                        results.set(panel.id, {
                            panelId: panel.id,
                            plan,
                            formattedTimeline
                        });

                    } catch (fmtError) {
                        const errorMessage = fmtError instanceof Error ? fmtError.message : String(fmtError);
                        logger.error(`[TimelineGenerator] Formatting failed for panel ${panel.id}:`, fmtError);
                        errors.push({
                            panelId: panel.id,
                            error: errorMessage
                        });
                    }
                });

            } catch (batchError) {
                // The whole batch failed (e.g. network error)
                const errorMessage = batchError instanceof Error ? batchError.message : String(batchError);
                logger.error(`[TimelineGenerator] Batch AI call failed: ${errorMessage}`);

                // Mark all panels in this batch as failed
                currentBatch.forEach(panel => {
                    errors.push({
                        panelId: panel.id,
                        error: `Batch failure: ${errorMessage}`
                    });
                });
            }
        });

        await Promise.all(batchPromises);

        // Report progress
        if (onProgress) {
            onProgress(results.size, panels.length);
        }
    }

    // Log summary with detailed error information
    if (errors.length > 0) {
        const successCount = results.size;
        const failureCount = errors.length;
        const failureRate = ((failureCount / panels.length) * 100).toFixed(1);

        logger.warn(
            `[TimelineGenerator] Failed to generate timelines for ${failureCount}/${panels.length} panels ` +
            `(${failureRate}% failure rate). ${successCount} succeeded.`
        );

        // Log first few errors in detail
        for (let idx = 0; idx < Math.min(errors.length, MAX_DETAILED_ERRORS); idx++) {
            const { panelId, error } = errors[idx];
            logger.warn(`[TimelineGenerator] Panel ${panelId} error: ${error}`);
        }
    } else {
        logger.info(`[TimelineGenerator] Successfully generated timelines for all ${panels.length} panels`);
    }

    return results;
}

/**
 * Filter and validate panels for timeline generation
 * 
 * Separates panels with valid sceneIds and validates that referenced scenes exist.
 * This function performs database queries to verify scene existence and fetch
 * scene context (episodeLocation) needed for timeline generation.
 * 
 * @param panels - Array of panels to filter
 * @returns Object containing:
 *   - validPanels: Panels with valid sceneIds that exist in database (sorted by order)
 *   - panelsWithoutSceneId: Panels that were skipped due to null sceneId
 *   - missingSceneIds: Scene IDs that were referenced but don't exist
 *   - totalCount: Total number of input panels
 */
export async function filterPanelsForTimelineGeneration(
    panels: PanelForTimelineGeneration[]
): Promise<{
    validPanels: Array<PanelForTimelineGeneration & { sceneId: string }>;
    panelsWithoutSceneId: PanelForTimelineGeneration[];
    missingSceneIds: string[];
    totalCount: number;
}> {
    if (panels.length === 0) {
        return {
            validPanels: [],
            panelsWithoutSceneId: [],
            missingSceneIds: [],
            totalCount: 0,
        };
    }

    // Separate panels with and without sceneId
    const panelsWithSceneId = panels.filter((p): p is typeof p & { sceneId: string } => p.sceneId !== null);
    const panelsWithoutSceneId = panels.filter(p => p.sceneId === null);

    if (panelsWithSceneId.length === 0) {
        return {
            validPanels: [],
            panelsWithoutSceneId,
            missingSceneIds: [],
            totalCount: panels.length,
        };
    }

    // Fetch scenes with episodeLocation for context
    const sceneIds = [...new Set(panelsWithSceneId.map(p => p.sceneId))];
    const scenesWithLocation = await prisma.scene.findMany({
        where: {
            id: { in: sceneIds }
        },
        include: {
            episodeLocation: {
                select: {
                    setting: true,
                }
            }
        }
    });
    const sceneMap = new Map(scenesWithLocation.map(s => [s.id, s]));

    // Identify missing scenes
    const missingSceneIds = sceneIds.filter(id => !sceneMap.has(id));

    // Filter to only panels with valid scenes, sorted by order
    const validPanels = panelsWithSceneId
        .filter(p => sceneMap.has(p.sceneId))
        .sort((a, b) => a.order - b.order);

    return {
        validPanels,
        panelsWithoutSceneId,
        missingSceneIds,
        totalCount: panels.length,
    };
}

/**
 * Convert panel data to timeline input format
 * 
 * Transforms panel data structure into the format expected by generateShotTimelinePlan.
 * This function handles the mapping between database panel structure and AI input format.
 * 
 * @param panel - Panel data with scene information (must have non-null sceneId)
 * @param scene - Scene object with episodeLocation (optional, for scene context)
 * @returns PanelTimelineInput for timeline generation
 */
export function convertPanelToTimelineInput(
    panel: PanelForTimelineGeneration & { sceneId: string },
    scene?: {
        episodeLocation?: {
            setting?: string | null;
        } | null;
    } | null
): PanelTimelineInput {
    return {
        id: panel.id,
        action: panel.action,
        sceneId: panel.sceneId,
        emotion: panel.emotion,
        cameraMotion: panel.cameraMotion,
        cameraType: panel.cameraType,
        focalLength: panel.focalLength,
        startFrameDescription: panel.startFrameDescription ?? null,
        dialogue: panel.dialogue,
        targetVideoDuration: panel.targetVideoDuration,
        scene: scene || null,
    };
}

/**
 * Update panels in database with generated shot timelines
 * 
 * Saves both the formatted timeline string (for Sora) and the JSON plan (for UI display).
 * Updates are performed in parallel for better performance.
 * 
 * @param tx - Database transaction client (must be within an active transaction)
 * @param timelines - Map of panel ID to timeline result
 * @returns Number of panels successfully updated
 */
export async function saveShotTimelinesToPanels(
    tx: Prisma.TransactionClient,
    timelines: Map<string, PanelTimelineResult>
): Promise<number> {
    if (timelines.size === 0) {
        return 0;
    }

    const now = new Date();
    let updatedCount = 0;
    const errors: Array<{ panelId: string; error: string }> = [];

    // Update panels in parallel for better performance
    const updatePromises = Array.from(timelines.entries()).map(async ([panelId, result]) => {
        try {
            await tx.panel.update({
                where: { id: panelId },
                data: {
                    shotTimeline: result.formattedTimeline,
                    shotTimelinePlanJson: JSON.stringify(result.plan),
                    shotTimelineUpdatedAt: now,
                },
            });
            updatedCount++;
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            logger.error(`[TimelineGenerator] Failed to save timeline for panel ${panelId}:`, error);
            errors.push({ panelId, error: errorMessage });
        }
    });

    await Promise.all(updatePromises);

    if (errors.length > 0) {
        logger.warn(`[TimelineGenerator] Failed to save ${errors.length}/${timelines.size} panel timelines`);
    }

    return updatedCount;
}
