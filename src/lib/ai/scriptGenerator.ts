import { getEffectiveModel, getAnalysisConfig } from "@/lib/config/server";
import { getTemplate, buildPrompt } from "./story/templateUtils";
import { parseJsonFromText } from "./jsonUtils";
import { safeGenerateContent } from "./safeGenerator";
import { getRepresentationTypeLabel, type RepresentationType } from "@/lib/style/profiles";
import type { ScriptBeat, ScriptDetailLevel, ScriptResult, EnhancedScriptBeat, EnhancedScriptResult, QualityScore } from "@/types/script";
import { findTextRange } from "@/lib/story/textHighlighting";
import { logger } from "@/lib/infra/logger";

/**
 * Get detail level guidance from configuration
 * Falls back to default values if not configured
 */
function getDetailGuidance(detailLevel: ScriptDetailLevel): { minBeats: number; maxBeats: number; minWords: number; maxWords: number; description: string; } {
  const analysisConfig = getAnalysisConfig();
  const configLevels = analysisConfig.ai_analysis.script_detail_levels;
  
  // Default fallback values
  const defaults: Record<ScriptDetailLevel, { minBeats: number; maxBeats: number; minWords: number; maxWords: number; description: string; }> = {
    low: {
      minBeats: 3,
      maxBeats: 4,
      minWords: 40,
      maxWords: 60,
      description: "只保留核心节奏与高阶目标（节奏缓慢，便于快速审阅）。",
    },
    medium: {
      minBeats: 5,
      maxBeats: 6,
      minWords: 60,
      maxWords: 80,
      description: "在节奏与细节之间保持平衡，包含关键动作、情绪和少量对话。",
    },
    high: {
      minBeats: 7,
      maxBeats: 9,
      minWords: 90,
      maxWords: 120,
      description: "细化到镜头动作、肢体与表情，带有画面构图建议，适用于动作/情绪高潮。",
    },
  };

  if (configLevels?.[detailLevel]) {
    const config = configLevels[detailLevel];
    return {
      minBeats: config.min_beats,
      maxBeats: config.max_beats,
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
  tone?: string,
  enhanced = false
) {
  const detail = getDetailGuidance(detailLevel);
  const toneLine = tone ? `语气：${tone}` : "语气：保持原始故事氛围。";

  const template = await getTemplate('generateScript');

  // Build enhanced section for JSON structure
  const enhancedSection = enhanced ? `,
      "qualityScore": {
        "completeness": 0.9,  // 0-1: 信息完整度（是否足够生成场景）
        "coherence": 0.85,    // 0-1: 连贯性（对话和描述是否一致）
        "visualClarity": 0.9  // 0-1: 视觉清晰度（是否有明确的镜头提示）
      }` : '';

  // Build enhanced instruction section
  const enhancedInstruction = enhanced ? `
**重要**：reference 字段必须是从原文中精确复制的连续文本片段，不要改写或总结，这将用于定位 beat 在原文中的位置。
确保每个 beat 都包含 qualityScore 评分。` : '';

  const normalInstruction = enhanced ? '' : `
必须包含 reference 片段；dialogue 和 summary 可以互补但不要重复。`;

  return buildPrompt(template, {
    storyText: storyText,
    representationLabel: representationLabel,
    toneLine: toneLine,
    enhancedSection: enhancedSection,
    detailLevel: detailLevel,
    detailDescription: detail.description,
    minBeats: detail.minBeats.toString(),
    maxBeats: detail.maxBeats.toString(),
    minWords: detail.minWords.toString(),
    maxWords: detail.maxWords.toString(),
    enhancedInstruction: enhancedInstruction,
    normalInstruction: normalInstruction
  });
}

function normalizeBeat(rawBeat: unknown, index: number): ScriptBeat {
  const row = rawBeat as Record<string, unknown> | null;
  const safeString = (value: unknown, fallback = "") => (typeof value === "string" ? value.trim() : fallback);
  const title = safeString(row?.["title"], `Beat ${index + 1}`);
  return {
    id: safeString(row?.["id"], `beat-${index + 1}`),
    title,
    summary: safeString(row?.["summary"], title),
    dialogue: safeString(row?.["dialogue"]),
    emotion: safeString(row?.["emotion"]),
    reference: safeString(row?.["reference"]),
    cameraHint: safeString(row?.["cameraHint"]),
    note: safeString(row?.["note"]),
  };
}

function normalizeEnhancedBeat(rawBeat: unknown, index: number, storyText: string): EnhancedScriptBeat {
  const row = rawBeat as Record<string, unknown> | null;
  const baseBeat = normalizeBeat(rawBeat, index);
  const enhanced: EnhancedScriptBeat = { ...baseBeat };

  // Extract quality score if provided by AI
  const rawQuality = row?.["qualityScore"] as Record<string, unknown> | undefined;
  if (rawQuality) {
    const toNumber = (val: unknown, fallback: number) => {
      const num = typeof val === "number" ? val : parseFloat(String(val));
      return !Number.isNaN(num) && num >= 0 && num <= 1 ? num : fallback;
    };
    enhanced.qualityScore = {
      completeness: toNumber(rawQuality.completeness, 0.7),
      coherence: toNumber(rawQuality.coherence, 0.7),
      visualClarity: toNumber(rawQuality.visualClarity, 0.7),
    };
  } else {
    // Fallback: calculate simple quality score based on content
    enhanced.qualityScore = calculateQualityScore(baseBeat);
  }

  // Try to find source range from reference
  if (baseBeat.reference && storyText) {
    const range = findTextRange(storyText, baseBeat.reference);
    if (range) {
      enhanced.sourceRange = range;
    }
  }

  return enhanced;
}

/**
 * Calculate a comprehensive quality score based on beat content
 * Uses multiple factors to assess quality more accurately
 */
function calculateQualityScore(beat: ScriptBeat): QualityScore {
  let completeness = 0;
  let coherence = 0;
  let visualClarity = 0;

  // Completeness: Check if beat has enough information to generate scenes
  if (beat.summary) {
    const summaryLength = beat.summary.trim().length;
    if (summaryLength >= 100) {
      completeness = 0.95;
    } else if (summaryLength >= 60) {
      completeness = 0.85;
    } else if (summaryLength >= 40) {
      completeness = 0.7;
    } else {
      completeness = 0.5;
    }
    
    // Bonus for having both action and dialogue
    if (beat.dialogue && beat.dialogue.trim().length > 0) {
      completeness = Math.min(1.0, completeness + 0.1);
    }
  } else {
    completeness = 0.3; // Very low if no summary
  }

  // Coherence: Check consistency between dialogue, emotion, and summary
  if (beat.dialogue && beat.dialogue.trim().length > 0) {
    coherence = 0.8;
    
    // Check if emotion matches dialogue tone
    if (beat.emotion) {
      coherence = 0.9;
    }
    
    // Check if summary mentions dialogue content
    if (beat.summary && beat.dialogue) {
      const dialogueKeywords = beat.dialogue
        .replace(/[：:]/g, '')
        .split(/[，,。.！!？?]/)
        .filter(s => s.trim().length > 2)
        .slice(0, 3); // Take first 3 phrases
      
      const summaryLower = beat.summary.toLowerCase();
      const hasDialogueContext = dialogueKeywords.some(keyword => 
        summaryLower.includes(keyword.toLowerCase())
      );
      
      if (hasDialogueContext) {
        coherence = Math.min(1.0, coherence + 0.1);
      }
    }
  } else if (beat.summary && beat.summary.length > 50) {
    // No dialogue but good summary
    coherence = 0.7;
  } else {
    coherence = 0.5;
  }

  // Visual Clarity: Check for visual/camera hints
  if (beat.cameraHint && beat.cameraHint.trim().length > 0) {
    visualClarity = 0.95;
  } else if (beat.summary) {
    // Check for visual keywords in summary
    const visualKeywords = [
      '特写', '远景', '中景', '近景', '俯视', '仰视', '镜头', '构图',
      'close-up', 'wide', 'medium', 'angle', 'shot', 'frame',
      '表情', '眼神', '动作', '姿态', '手势', '肢体'
    ];
    const summaryLower = beat.summary.toLowerCase();
    const hasVisualKeywords = visualKeywords.some(keyword => 
      summaryLower.includes(keyword.toLowerCase())
    );
    
    if (hasVisualKeywords) {
      visualClarity = 0.75;
    } else {
      visualClarity = 0.5;
    }
  } else {
    visualClarity = 0.3;
  }

  // Reference quality bonus
  if (beat.reference && beat.reference.trim().length >= 50) {
    completeness = Math.min(1.0, completeness + 0.05);
    coherence = Math.min(1.0, coherence + 0.05);
  }

  return {
    completeness: Math.round(completeness * 100) / 100,
    coherence: Math.round(coherence * 100) / 100,
    visualClarity: Math.round(visualClarity * 100) / 100,
  };
}

/**
 * Validate beat quality and filter out low-quality beats
 */
export interface BeatValidationResult {
  passed: ScriptBeat[];
  failed: Array<{ beat: ScriptBeat; reason: string }>;
}

export async function validateBeatQuality(beats: ScriptBeat[]): Promise<BeatValidationResult> {
  const validationResults = beats.map(beat => {
    const issues: string[] = [];

    // Check required fields
    if (!beat.summary || beat.summary.trim().length < 20) {
      issues.push('summary 过短（至少需要20字符）');
    }

    // Check reference fragment if provided
    if (beat.reference) {
      if (beat.reference.trim().length < 30) {
        issues.push('reference 片段过短（至少需要30字符）');
      }
    } else {
      // Reference is optional but recommended
      issues.push('缺少 reference 片段（建议包含以支持文本定位）');
    }

    // Check visual clarity
    const hasVisualHints = beat.cameraHint ||
      (beat.summary && /(特写|远景|中景|近景|俯视|仰视|镜头|构图)/.test(beat.summary));
    if (!hasVisualHints) {
      issues.push('缺少镜头提示（建议添加 cameraHint 或视觉关键词）');
    }

    // Check minimum required fields
    if (!beat.title || beat.title.trim().length === 0) {
      issues.push('缺少 title');
    }

    return { beat, issues };
  });

  const passed = validationResults
    .filter(r => r.issues.length === 0)
    .map(r => r.beat);

  const failed = validationResults
    .filter(r => r.issues.length > 0)
    .map(r => ({ beat: r.beat, reason: r.issues.join('; ') }));

  // Log validation results
  if (failed.length > 0) {
    console.warn(`[validateBeatQuality] ${failed.length}/${beats.length} beats failed validation:`,
      failed.map(f => `${f.beat.id}: ${f.reason}`).join(', '));
  }

  return { passed, failed };
}

function normalizeScriptResult(parsed: unknown, detailLevel: ScriptDetailLevel): ScriptResult {
  const raw = parsed as { scriptText?: unknown; beats?: unknown; detailLevel?: unknown };
  const beatsArray = Array.isArray(raw?.beats) ? raw.beats : [];
  const beats = beatsArray.map((beat, index) => normalizeBeat(beat, index));
  const scriptText = typeof raw?.scriptText === "string"
    ? raw.scriptText.trim()
    : beats.map((beat, idx) => `${idx + 1}. ${beat.title}: ${beat.summary}`).join("\n");
  const outputDetailLevel = raw?.detailLevel === "low" || raw?.detailLevel === "medium" || raw?.detailLevel === "high"
    ? (raw.detailLevel as ScriptDetailLevel)
    : detailLevel;

  return { scriptText, beats, detailLevel: outputDetailLevel };
}

function normalizeEnhancedScriptResult(
  parsed: unknown,
  detailLevel: ScriptDetailLevel,
  storyText: string
): EnhancedScriptResult {
  const raw = parsed as { scriptText?: unknown; beats?: unknown; detailLevel?: unknown };
  const beatsArray = Array.isArray(raw?.beats) ? raw.beats : [];
  const beats = beatsArray.map((beat, index) => normalizeEnhancedBeat(beat, index, storyText));
  const scriptText = typeof raw?.scriptText === "string"
    ? raw.scriptText.trim()
    : beats.map((beat, idx) => `${idx + 1}. ${beat.title}: ${beat.summary}`).join("\n");
  const outputDetailLevel = raw?.detailLevel === "low" || raw?.detailLevel === "medium" || raw?.detailLevel === "high"
    ? (raw.detailLevel as ScriptDetailLevel)
    : detailLevel;

  return { scriptText, beats, detailLevel: outputDetailLevel };
}



export async function generateScript(
  storyText: string,
  options?: {
    detailLevel?: ScriptDetailLevel;
    tone?: string;
    representationType?: RepresentationType;
    enhanced?: boolean; // Request enhanced output with quality scores
    episodeId?: string; // For audit logging
    sanitizationConfig?: {
      episode?: import("@/types/episode").EpisodeSanitizationConfig | null;
      series?: import("@/types/episode").SeriesSanitizationConfig | null;
    };
  }
): Promise<ScriptResult | EnhancedScriptResult> {
  const requestedDetailLevel = options?.detailLevel || "medium";
  
  // Validate detail level
  if (!validateDetailLevel(requestedDetailLevel)) {
    logger.error(`[generateScript] Invalid detailLevel: "${requestedDetailLevel}", falling back to "medium"`);
    throw new Error(`Invalid detailLevel: "${requestedDetailLevel}". Must be one of: low, medium, high`);
  }
  
  const detailLevel = requestedDetailLevel;
  const enhanced = options?.enhanced ?? false;
  const representationLabel = options?.representationType
    ? getRepresentationTypeLabel(options.representationType)
    : "通用";

  const createPrompt = async (text: string) => await buildScriptPrompt(
    text,
    detailLevel,
    representationLabel,
    options?.tone,
    enhanced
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
            enhanced,
            tone: options?.tone,
            retries: attempt
          }
        );
      }

      let result: ScriptResult | EnhancedScriptResult;
      if (enhanced) {
        result = normalizeEnhancedScriptResult(parseJsonFromText(responseText), detailLevel, storyText);
      } else {
        result = normalizeScriptResult(parseJsonFromText(responseText), detailLevel);
      }

      // Validate result quality
      if (result.beats.length === 0) {
        throw new Error("Generated script has no beats");
      }

      // Validate beat count matches detail level expectations
      const detail = getDetailGuidance(detailLevel);
      if (result.beats.length < detail.minBeats) {
        logger.warn(`[generateScript] Generated ${result.beats.length} beats, expected at least ${detail.minBeats} for ${detailLevel} level`);
        // Don't throw, but log warning - AI might have valid reasons for fewer beats
      } else if (result.beats.length > detail.maxBeats) {
        logger.warn(`[generateScript] Generated ${result.beats.length} beats, expected at most ${detail.maxBeats} for ${detailLevel} level`);
        // Optionally truncate to maxBeats if significantly over
        if (result.beats.length > detail.maxBeats * 1.5) {
          logger.warn(`[generateScript] Truncating beats from ${result.beats.length} to ${detail.maxBeats}`);
          result.beats = result.beats.slice(0, detail.maxBeats);
        }
      }

      // Validate each beat has minimum required fields
      const invalidBeats = result.beats.filter(beat => 
        !beat.title || !beat.summary || beat.summary.trim().length < 20
      );
      
      if (invalidBeats.length > 0) {
        logger.warn(`[generateScript] Found ${invalidBeats.length} beats with missing required fields`);
        // Remove invalid beats
        result.beats = result.beats.filter(beat => 
          beat.title && beat.summary && beat.summary.trim().length >= 20
        );
        
        if (result.beats.length === 0) {
          throw new Error("All beats failed validation - no valid beats remaining");
        }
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
