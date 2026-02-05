
import { logger } from "@/lib/infra/logger";
import { ShotTimelineService } from "@/lib/episode/services/shotTimelineService";
import { withTimeout, type ParseMetrics } from "../common";

export interface ShotTimelineResult {
    panelsWithTimeline: number;
    totalPanels: number;
    totalPhases: number;
    averagePhases: number;
    coverage: number;
}

export async function generateShotTimelines(
    episodeId: string,
    panelCount: number,
    shotTimelineStats: ShotTimelineResult | undefined,
    onProgress?: (progress: number, message: string, feedbackData?: Record<string, unknown>, metrics?: ParseMetrics) => void | Promise<void>,
    metrics: ParseMetrics = {}
) {
    if (panelCount > 0) {
        const timelineStartTime = Date.now();
        const timelineTimeout = 600000; // 10 minutes for AI generation

        if (onProgress) {
            await onProgress(90, "生成分镜时间轴", undefined, metrics);
        }

        try {
            const timelineResult = await withTimeout(
                ShotTimelineService.generateAndSaveShotTimelines(episodeId),
                timelineTimeout,
                "分镜时间轴生成超时"
            );

            if (timelineResult.generated > 0) {
                // Update stats for return
                if (!shotTimelineStats) {
                    shotTimelineStats = {
                        panelsWithTimeline: 0,
                        totalPanels: timelineResult.total,
                        totalPhases: 0, // Unknown without fetch, but that's fine
                        averagePhases: 0,
                        coverage: 0
                    };
                }
                shotTimelineStats.panelsWithTimeline += timelineResult.generated;
                shotTimelineStats.coverage = shotTimelineStats.panelsWithTimeline / (shotTimelineStats.totalPanels || 1);
            }
        } catch (error) {
            logger.error(`[StoryTask] Shot timeline generation failed:`, error as Error);
            // Don't fail the task
        }
    }

    return shotTimelineStats;
}
