import { getEffectiveModel } from "@/lib/config/server";
import { getTemplate, buildPrompt } from "./story/templateUtils";
import { parseJsonFromText } from "./jsonUtils";
import { safeGenerateContent } from "./safeGenerator";
import { getRepresentationTypeLabel, type RepresentationType } from "@/lib/style/profiles";
import type { ScriptDetailLevel, ScriptResult } from "@/types/script";
import { logger } from "@/lib/infra/logger";
import { getDetailGuidance, validateDetailLevel, buildToneLine } from "./story/scriptUtils";

async function buildScriptPrompt(
  storyText: string,
  detailLevel: ScriptDetailLevel,
  representationLabel: string,
  tone?: string
) {
  const detail = getDetailGuidance(detailLevel, "[buildScriptPrompt]");
  const toneLine = buildToneLine(tone);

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


/**
 * Normalize and validate story summary result from AI response
 * 
 * @param parsed - Parsed JSON response from AI
 * @param defaultDetailLevel - Default detail level to use if not provided in response
 * @returns Normalized ScriptResult (with storySummary field)
 */
function normalizeScriptResult(parsed: unknown, defaultDetailLevel: ScriptDetailLevel): ScriptResult {
  const raw = parsed as { scriptText?: unknown; detailLevel?: unknown }; // Template still uses scriptText
  const storySummary = typeof raw?.scriptText === "string"
    ? raw.scriptText.trim()
    : "";
  
  // Validate detail level from response, fallback to default
  const outputDetailLevel = raw?.detailLevel && validateDetailLevel(String(raw.detailLevel))
    ? (raw.detailLevel as ScriptDetailLevel)
    : defaultDetailLevel;

  return { storySummary, detailLevel: outputDetailLevel };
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
    const errorMessage = `Invalid detailLevel: "${requestedDetailLevel}". Must be one of: low, medium, high`;
    logger.error(`[generateScript] ${errorMessage}`);
    throw new Error(errorMessage);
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

      // Validate result quality - only check storySummary
      if (!result.storySummary || result.storySummary.trim().length === 0) {
        throw new Error("Generated story summary has no content");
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
