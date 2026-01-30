import prisma from "@/lib/infra/db";
import { logger } from "@/lib/infra/logger";
import {
    generateShotTimelinesForPanels,
    saveShotTimelinesToPanels,
    convertPanelToTimelineInput,
    type PanelTimelineInput,
    type PanelForTimelineGeneration,
} from "./resourceCreators/timelineGenerator";

/**
 * Default concurrency for shot timeline generation
 */
const DEFAULT_CONCURRENCY = 3;

/**
 * Transaction timeout configurations
 */
const TRANSACTION_TIMEOUTS = {
    MEDIUM: { timeout: 60000, maxWait: 10000 },    // 60s - moderate operations
} as const;

export class ShotTimelineService {
    /**
     * Generate and save shot timelines for all panels in an episode.
     * This orchestrates the generation process: fetching panels, filtering, generating, and saving.
     */
    static async generateAndSaveShotTimelines(
        episodeId: string,
        onProgress?: (completed: number, total: number) => void
    ) {
        // Fetch all panels for the episode
        const panels = await prisma.panel.findMany({
            where: { episodeId },
            include: {
                scene: {
                    include: {
                        episodeLocation: {
                            select: { setting: true }
                        }
                    }
                }
            },
            orderBy: [
                { scene: { order: "asc" } },
                { order: "asc" }
            ]
        });

        if (panels.length === 0) {
            logger.info(`[ShotTimelineService] No panels found for episode ${episodeId}, skipping shot timeline generation.`);
            return {
                total: 0,
                generated: 0,
                skipped: 0
            };
        }

        try {
            logger.info(`[ShotTimelineService] Generating shot timelines for ${panels.length} panels (episode: ${episodeId})...`);

            const totalCount = panels.length;

            // Filter valid panels and ensure scene is present
            // Using reduce to filter and map in one pass with type safety would be cleaner,
            // but map + filter w/ type guard is also fine.
            const validPanelsWithScene = panels.filter(
                (p): p is typeof p & { scene: NonNullable<typeof p.scene> } => p.sceneId !== null && p.scene !== null
            );

            // Map to timeline input
            const panelTimelineInputs: PanelTimelineInput[] = validPanelsWithScene.map(panel => {
                // Ensure sceneId is treated as string (it is checked in filter, but Typescript might need hint for partial compatibility)
                if (!panel.sceneId) return null; // Should be impossible due to filter above

                return convertPanelToTimelineInput(
                    panel as unknown as (PanelForTimelineGeneration & { sceneId: string }),
                    panel.scene
                );
            }).filter((p): p is PanelTimelineInput => p !== null);


            if (panelTimelineInputs.length === 0) {
                logger.warn(`[ShotTimelineService] No valid panels for generation after filtering.`);
                return { total: totalCount, generated: 0, skipped: totalCount };
            }

            // Generate timelines
            const timelines = await generateShotTimelinesForPanels(
                panelTimelineInputs,
                {
                    concurrency: DEFAULT_CONCURRENCY,
                    onProgress: (completed, total) => {
                        logger.debug(`[ShotTimelineService] Shot timeline progress: ${completed}/${total}`);
                        if (onProgress) onProgress(completed, total);
                    }
                }
            );

            // Save timelines to database (Independent transaction)
            if (timelines.size > 0) {
                await prisma.$transaction(async (tx) => {
                    await saveShotTimelinesToPanels(tx, timelines);
                }, TRANSACTION_TIMEOUTS.MEDIUM);

                const skippedCount = totalCount - timelines.size;
                logger.info(
                    `[ShotTimelineService] Successfully generated and saved shot timelines for ${timelines.size}/${totalCount} panels` +
                    (skippedCount > 0 ? ` (${skippedCount} skipped)` : '')
                );

                return {
                    total: totalCount,
                    generated: timelines.size,
                    skipped: skippedCount
                };
            } else {
                logger.error(
                    `[ShotTimelineService] No shot timelines were generated for ${totalCount} panels.`
                );
                return { total: totalCount, generated: 0, skipped: totalCount };
            }
        } catch (error) {
            logger.error(`[ShotTimelineService] Failed to generate shot timelines:`, error as Error);
            throw error;
        }
    }
}
