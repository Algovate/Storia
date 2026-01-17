/**
 * AI Analysis - Main entry point for Video Director
 * 
 * This module orchestrates video analysis by coordinating:
 * - Panel analysis (panelAnalyzer.ts)
 * - Prompt building (promptBuilder.ts)
 * - Config mapping (configMapper.ts)
 */

import { buildContentArray } from "@/lib/ai/config";
import { unifiedAI } from "@/lib/ai/unifiedClient";
import type { PanelAnalysisInput, VideoDirectorConfig } from "./types";
import { buildVideoDirectorConfig } from "@/lib/ai/configBuilder";
import { parseAIBatchConfigs } from "@/lib/ai/videoConfigBuilder";
import { getAnalysisConfig, getEffectiveModel } from "@/lib/config/server";

// Import from split modules
import { analyzePanel, analyzePanelBatch } from "./panelAnalyzer";
import { buildAnalysisPrompt } from "./promptBuilder";
import { loadPanelDataForAnalysis, createDefaultConfig } from "./configMapper";

// Re-export for external consumers
export { analyzePanel, analyzePanelBatch } from "./panelAnalyzer";
export { buildAnalysisPrompt, buildDurationContext, buildPanelPromptSection } from "./promptBuilder";
export { loadPanelDataForAnalysis, createDefaultConfig } from "./configMapper";
export { parseAIBatchConfigs } from "@/lib/ai/videoConfigBuilder";
import { LogTimer } from "@/lib/infra/performance-logger";
import { logger } from "@/lib/infra/logger"; // Import logger
import { logDirectorAudit } from "@/lib/audit/directorAudit";

/**
 * Call AI model to generate video configurations
 */
export async function callVideoDirectorAI(prompt: string, episodeId: string): Promise<string> {
    const contents = [{ parts: buildContentArray(prompt) }];
    const startTime = performance.now();

    const response = await unifiedAI.models.generateContent({
        model: getEffectiveModel("video_director", "text"),
        contents,
        config: {
            temperature: 0.3,
            responseMimeType: "application/json"
        }
    });

    const responseText = response.text || "";

    // Audit Log
    const { videoAudit } = await import("@/lib/audit/auditHelper");
    videoAudit.log(
        "generate_config",
        episodeId,
        startTime,
        prompt,
        responseText,
        {
            model: getEffectiveModel("video_director", "text"),
            modelParams: { temperature: 0.3 }
        }
    );

    return responseText;
}

/**
 * Perform batch analysis on prepared panel data
 */
export async function performBatchAnalysis(
    panelsData: PanelAnalysisInput[],
    scope: "audio" | "video" | "all",
    episodeId: string,
    targetDuration: number = 180,
    durationBudgetByPanelId?: Record<string, number>,
    videoModel?: string | null,
    enableEnrichment: boolean = true
): Promise<VideoDirectorConfig[]> {
    const analysisResults = await analyzePanelBatch(panelsData, scope, episodeId, enableEnrichment);
    const analysisConfig = getAnalysisConfig().ai_analysis;
    const bufferSeconds = analysisConfig.duration_budget?.buffer_seconds ?? 2;

    // Generate prompt with episode target duration context
    const prompt = buildAnalysisPrompt(
        analysisResults,
        targetDuration,
        durationBudgetByPanelId,
        bufferSeconds,
        videoModel
    );

    // Call AI
    try {
        const timer = LogTimer.start("CallVideoDirectorAI");
        const aiResponseText = await callVideoDirectorAI(prompt, episodeId);
        timer.end();
        const batchConfigs = parseAIBatchConfigs(aiResponseText);

        const configs: VideoDirectorConfig[] = [];

        if (batchConfigs.length > 0) {
            for (const config of batchConfigs) {
                const analysisResult = analysisResults.find(r => r.panel.order === config.order);
                if (!analysisResult) continue;

                const { panel, visualVideoResult, visualAudioResult, dialogueAnalysisResult, visualEnrichment } = analysisResult;

                // Build final config using config builder
                const finalConfig = buildVideoDirectorConfig(
                    panel,
                    config,
                    scope,
                    visualVideoResult,
                    visualAudioResult,
                    dialogueAnalysisResult,
                    visualEnrichment || null
                );

                if ((scope === "all" || scope === "video") && durationBudgetByPanelId) {
                    const budgetDuration = durationBudgetByPanelId[panel.id];
                    if (budgetDuration !== undefined) {
                        finalConfig.duration = budgetDuration;
                    }
                }

                configs.push(finalConfig);
            }
        } else {
            // Fill with defaults if AI provided no structured output
            for (const { panel } of analysisResults) {
                const defaultConfig = createDefaultConfig(panel, scope, "默认配置（AI分析失败）");
                if ((scope === "all" || scope === "video") && durationBudgetByPanelId) {
                    const budgetDuration = durationBudgetByPanelId[panel.id];
                    if (budgetDuration !== undefined) {
                        defaultConfig.duration = budgetDuration;
                    }
                }
                configs.push(defaultConfig);
            }
        }

        return configs;
    } catch (error) {
        logger.error("AI Analysis Batch Error:", error as Error);
        // Fill with defaults on error
        return analysisResults.map(({ panel }) =>
            createDefaultConfig(panel, scope, "默认配置（处理错误）")
        );
    }
}
