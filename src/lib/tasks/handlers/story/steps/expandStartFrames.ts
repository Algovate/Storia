
import { logger } from "@/lib/infra/logger";
import { assessStartFrameQuality, expandStartFrameDescriptionsBatch } from "@/lib/ai/storyEngine";
import { withTimeout, type ParseMetrics } from "../common";
import { getAnalysisConfig } from "@/lib/config/server";

export interface ExpandStartFramesOptions {
    episodeSanitizationConfig: any;
    seriesSanitizationConfig: any;
}

export async function expandStartFrames(
    parsedData: any,
    options: ExpandStartFramesOptions,
    onProgress?: (progress: number, message: string, feedbackData?: Record<string, unknown>, metrics?: ParseMetrics) => void | Promise<void>,
    metrics: ParseMetrics = {}
) {
    const analysisConfig = getAnalysisConfig().ai_analysis;
    const { episodeSanitizationConfig, seriesSanitizationConfig } = options;

    if (analysisConfig.start_frame_expansion?.auto_expand && parsedData.scenes) {
        logger.debug("[StoryTask] Auto-expanding low-quality start-frame descriptions...");

        const scenes = parsedData.scenes;
        type PanelToExpand = {
            scene: any;
            panel: any;
            sceneIndex: number;
            panelIndex: number;
        };

        const panelsToExpand: PanelToExpand[] = [];
        for (let si = 0; si < scenes.length; si++) {
            const scene = scenes[si];
            if (!scene.panels) continue;
            for (let pi = 0; pi < scene.panels.length; pi++) {
                const panel = scene.panels[pi];
                const desc = panel.startFrame?.description?.trim();
                if (!desc) continue;
                const assessment = assessStartFrameQuality(desc);
                if (assessment.needsExpansion) {
                    panelsToExpand.push({ scene, panel, sceneIndex: si, panelIndex: pi });
                }
            }
        }

        if (panelsToExpand.length > 0) {
            const expansionStartTime = Date.now();
            let expandedCount = 0;
            let failedCount = 0;

            if (onProgress) {
                await onProgress(
                    50,
                    `扩展首帧描述 1-${panelsToExpand.length}/${panelsToExpand.length}`,
                    undefined,
                    metrics
                );
            }

            try {
                const panelData = panelsToExpand.map(({ scene, panel }) => {
                    let characters: string[] | null = null;
                    try {
                        const cv = panel.charactersOnScreen;
                        if (Array.isArray(cv)) characters = cv;
                        else if (typeof cv === "string") {
                            const parsed = JSON.parse(cv) as unknown;
                            if (Array.isArray(parsed) && parsed.every((x): x is string => typeof x === "string")) {
                                characters = parsed;
                            }
                        }
                    } catch {
                        characters = null;
                    }
                    const desc = panel.startFrame?.description ?? "";
                    return {
                        description: desc,
                        characters,
                        dialogue: panel.dialogue || null,
                        setting: scene.setting || null,
                    };
                });

                const expansionTimeout = 300000;
                const expandedResults = await withTimeout(
                    expandStartFrameDescriptionsBatch(panelData, {
                        sanitizationConfig: {
                            episode: episodeSanitizationConfig,
                            series: seriesSanitizationConfig,
                        },
                        batchSize: 20,
                    }),
                    expansionTimeout,
                    "Batch start-frame expansion timeout"
                );

                panelsToExpand.forEach(({ panel }, index) => {
                    const sf = panel.startFrame;
                    const orig = sf?.description ?? "";
                    const expanded = expandedResults.get(index);
                    if (sf && expanded && expanded !== orig) {
                        sf.description = expanded;
                        expandedCount++;
                    } else {
                        failedCount++;
                    }
                });
            } catch (error) {
                logger.error("[StoryTask] Batch start-frame expansion failed:", error as Error);
                failedCount = panelsToExpand.length;
            }

            metrics.startFrameExpansionTime = Date.now() - expansionStartTime;
            metrics.startFrameExpansionCount = expandedCount;
            metrics.startFrameExpansionFailed = failedCount;

            if (expandedCount > 0) {
                logger.debug(
                    `[StoryTask] Expanded ${expandedCount} start-frame descriptions (${failedCount} failed)`
                );
            }

            if (onProgress) {
                await onProgress(
                    60,
                    `完成首帧描述扩展（${expandedCount} 个成功，${failedCount} 个失败）`,
                    {
                        startFrameExpansion: {
                            total: panelsToExpand.length,
                            expanded: expandedCount,
                            failed: failedCount,
                        },
                    },
                    metrics
                );
            }
        }
    }
}
