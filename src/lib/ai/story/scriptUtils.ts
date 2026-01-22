import { getAnalysisConfig } from "@/lib/config/server";
import { logger } from "@/lib/infra/logger";
import type { ScriptDetailLevel } from "@/types/script";

/**
 * Detail level guidance configuration
 */
export interface DetailGuidance {
    minWords: number;
    maxWords: number;
    description: string;
}

/**
 * Default detail level guidance values
 */
const DEFAULT_DETAIL_GUIDANCE: Record<ScriptDetailLevel, DetailGuidance> = {
    low: {
        minWords: 100,
        maxWords: 150,
        description: "只保留核心节奏与高阶目标（节奏缓慢，便于快速审阅）。",
    },
    medium: {
        minWords: 200,
        maxWords: 300,
        description: "在节奏与细节之间保持平衡，包含关键动作、情绪和少量对话。",
    },
    high: {
        minWords: 400,
        maxWords: 600,
        description: "细化到镜头动作、肢体与表情，带有画面构图建议，适用于动作/情绪高潮。",
    },
};

/**
 * Get detail level guidance from configuration
 * Falls back to default values if not configured
 * 
 * @param detailLevel - The script detail level
 * @param logPrefix - Optional prefix for log messages (for context)
 * @returns Detail guidance configuration
 */
export function getDetailGuidance(
    detailLevel: ScriptDetailLevel,
    logPrefix: string = "[getDetailGuidance]"
): DetailGuidance {
    const analysisConfig = getAnalysisConfig();
    const configLevels = analysisConfig.ai_analysis.script_detail_levels;

    if (configLevels?.[detailLevel]) {
        const config = configLevels[detailLevel];
        return {
            minWords: config.min_words,
            maxWords: config.max_words,
            description: config.description,
        };
    }

    logger.warn(`${logPrefix} Configuration not found for detailLevel "${detailLevel}", using defaults`);
    return DEFAULT_DETAIL_GUIDANCE[detailLevel];
}

/**
 * Validate that a detail level is valid
 * 
 * @param detailLevel - The detail level to validate
 * @returns True if valid, false otherwise
 */
export function validateDetailLevel(detailLevel: string): detailLevel is ScriptDetailLevel {
    return detailLevel === "low" || detailLevel === "medium" || detailLevel === "high";
}

/**
 * Build tone line string for script generation
 * 
 * @param tone - Optional tone string
 * @returns Formatted tone line
 */
export function buildToneLine(tone?: string): string {
    return tone ? `语气：${tone}` : "语气：保持原始故事氛围。";
}
