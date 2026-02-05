
import { logger } from "@/lib/infra/logger";
import { generateScript } from "@/lib/ai/scriptGenerator";
import { getAnalysisConfig } from "@/lib/config/server";
import { withTimeout, type ParseMetrics } from "../common";
import type { ScriptResult, ScriptDetailLevel } from "@/types/script";
import type { RepresentationType } from "@/lib/style/profiles";

export interface GenerateScriptOptions {
    rawText: string;
    detailLevel: ScriptDetailLevel;
    representationType?: RepresentationType;
    episodeId: string;
}

export async function generateScriptWithTimeout(
    options: GenerateScriptOptions,
    onProgress?: (progress: number, message: string, feedbackData?: Record<string, unknown>, metrics?: ParseMetrics) => void | Promise<void>,
    metrics: ParseMetrics = {}
): Promise<ScriptResult | null> {
    const { rawText, detailLevel, representationType, episodeId } = options;
    let scriptResult: ScriptResult | null = null;
    const scriptTimeout = 300000; // 5 minutes

    try {
        if (onProgress) {
            await onProgress(30, "生成剧本", undefined, metrics);
        }
        const scriptStartTime = Date.now();

        scriptResult = await withTimeout(
            generateScript(rawText, {
                detailLevel,
                representationType,
                episodeId,
            }),
            scriptTimeout,
            "剧本生成超时（5分钟）"
        );

        metrics.scriptGenerationTime = Date.now() - scriptStartTime;

        // Update progress with script result summary
        if (scriptResult && onProgress) {
            await onProgress(30, "生成剧本", {
                scriptResult: {
                    detailLevel: scriptResult.detailLevel,
                }
            }, metrics);
        }
    } catch (error) {
        logger.warn(`[StoryTask] Script generation failed, falling back to raw story:`, { error });
        // Continue without script
    }

    return scriptResult;
}
