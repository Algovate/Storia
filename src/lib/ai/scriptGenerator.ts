import { getEffectiveModel, getAnalysisConfig } from "@/lib/config/server";
import { getTemplate, buildPrompt } from "./story/templateUtils";
import { parseJsonFromText } from "./jsonUtils";
import { safeGenerateContent } from "./safeGenerator";
import { getRepresentationTypeLabel, type RepresentationType } from "@/lib/style/profiles";
import type { ScriptDetailLevel, ScriptResult } from "@/types/script";
import { logger } from "@/lib/infra/logger";

/**
 * Get detail level guidance from configuration
 * Falls back to default values if not configured
 */
function getDetailGuidance(detailLevel: ScriptDetailLevel): { minWords: number; maxWords: number; description: string; } {
  const analysisConfig = getAnalysisConfig();
  const configLevels = analysisConfig.ai_analysis.script_detail_levels;
  
  // Default fallback values
  const defaults: Record<ScriptDetailLevel, { minWords: number; maxWords: number; description: string; }> = {
    low: {
      minWords: 40,
      maxWords: 60,
      description: "只保留核心节奏与高阶目标（节奏缓慢，便于快速审阅）。",
    },
    medium: {
      minWords: 60,
      maxWords: 80,
      description: "在节奏与细节之间保持平衡，包含关键动作、情绪和少量对话。",
    },
    high: {
      minWords: 90,
      maxWords: 120,
      description: "细化到镜头动作、肢体与表情，带有画面构图建议，适用于动作/情绪高潮。",
    },
  };

  if (configLevels?.[detailLevel]) {
    const config = configLevels[detailLevel];
    return {
      minWords: config.min_words,
      maxWords: config.max_words,
      description: config.description,
    };
  }

  logger.warn(`[getDetailGuidance] Configuration not found for detailLevel "${detailLevel}", using defaults`);
  return defaults[detailLevel];
}

/**
 * Validate that a detail level is valid
 */
function validateDetailLevel(detailLevel: string): detailLevel is ScriptDetailLevel {
  return detailLevel === "low" || detailLevel === "medium" || detailLevel === "high";
}

async function buildScriptPrompt(
  storyText: string,
  detailLevel: ScriptDetailLevel,
  representationLabel: string,
  tone?: string
) {
  const detail = getDetailGuidance(detailLevel);
  const toneLine = tone ? `语气：${tone}` : "语气：保持原始故事氛围。";

  const template = await getTemplate('generateScript');

  return buildPrompt(template, {
    storyText: storyText,
    representationLabel: representationLabel,
    toneLine: toneLine,
    detailLevel: detailLevel,
    detailDescription: detail.description,
    minWords: detail.minWords.toString(),
    maxWords: detail.maxWords.toString(),
  });
}


function normalizeScriptResult(parsed: unknown, detailLevel: ScriptDetailLevel): ScriptResult {
  const raw = parsed as { scriptText?: unknown; detailLevel?: unknown };
  const scriptText = typeof raw?.scriptText === "string"
    ? raw.scriptText.trim()
    : "";
  const outputDetailLevel = raw?.detailLevel === "low" || raw?.detailLevel === "medium" || raw?.detailLevel === "high"
    ? (raw.detailLevel as ScriptDetailLevel)
    : detailLevel;

  return { scriptText, detailLevel: outputDetailLevel };
}



export async function generateScript(
  storyText: string,
  options?: {
    detailLevel?: ScriptDetailLevel;
    tone?: string;
    representationType?: RepresentationType;
    episodeId?: string; // For audit logging
    sanitizationConfig?: {
      episode?: import("@/types/episode").EpisodeSanitizationConfig | null;
      series?: import("@/types/episode").SeriesSanitizationConfig | null;
    };
  }
): Promise<ScriptResult> {
  const requestedDetailLevel = options?.detailLevel || "medium";
  
  // Validate detail level
  if (!validateDetailLevel(requestedDetailLevel)) {
    logger.error(`[generateScript] Invalid detailLevel: "${requestedDetailLevel}", falling back to "medium"`);
    throw new Error(`Invalid detailLevel: "${requestedDetailLevel}". Must be one of: low, medium, high`);
  }
  
  const detailLevel = requestedDetailLevel;
  const representationLabel = options?.representationType
    ? getRepresentationTypeLabel(options.representationType)
    : "通用";

  const createPrompt = async (text: string) => await buildScriptPrompt(
    text,
    detailLevel,
    representationLabel,
    options?.tone
  );

  const initialPrompt = createPrompt(storyText);
  const startTime = performance.now();

  const maxRetries = 2;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const responseText = await safeGenerateContent(storyText, createPrompt, {
        modelKey: "story_script",
        logPrefix: `[generateScript]${attempt > 0 ? ` (retry ${attempt})` : ''}`,
        sanitizationConfig: options?.sanitizationConfig
      });

      // Audit Logging
      if (options?.episodeId) {
        const { storyAudit } = await import("@/lib/audit/auditHelper");
        storyAudit.log(
          "generate_script",
          options.episodeId,
          startTime,
          initialPrompt,
          responseText,
          {
            model: getEffectiveModel("story_script", "text"),
            detailLevel,
            tone: options?.tone,
            retries: attempt
          }
        );
      }

      const result = normalizeScriptResult(parseJsonFromText(responseText), detailLevel);

      // Validate result quality - only check scriptText
      if (!result.scriptText || result.scriptText.trim().length === 0) {
        throw new Error("Generated script has no scriptText");
      }

      return result;
    } catch (error) {
      lastError = error as Error;
      const errorMessage = lastError.message || String(lastError);

      // Don't retry on certain errors
      if (
        errorMessage.includes("INVALID_API_KEY") ||
        errorMessage.includes("PERMISSION_DENIED") ||
        errorMessage.includes("quota") ||
        errorMessage.includes("RESOURCE_EXHAUSTED")
      ) {
        logger.error(`[generateScript] Non-retryable error: ${errorMessage}`);
        throw lastError;
      }

      // Retry on transient errors
      if (attempt < maxRetries) {
        const retryDelay = Math.min(1000 * Math.pow(2, attempt), 5000); // Exponential backoff, max 5s
        logger.warn(`[generateScript] Attempt ${attempt + 1} failed: ${errorMessage}. Retrying in ${retryDelay}ms...`);
        await new Promise(resolve => setTimeout(resolve, retryDelay));
        continue;
      }
    }
  }

  // All retries exhausted
  logger.error(`[generateScript] Failed after ${maxRetries + 1} attempts: ${lastError?.message}`);
  throw lastError || new Error("Script generation failed after retries");
}
