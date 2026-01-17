import { getEffectiveModel } from "@/lib/config/server";
import { getTemplate, buildPrompt } from "./story/templateUtils";
import { parseJsonFromText } from "./jsonUtils";
import { safeGenerateContent } from "./safeGenerator";
import { getRepresentationTypeLabel, type RepresentationType } from "@/lib/style/profiles";
import type { ScriptBeat, ScriptDetailLevel, ScriptResult, EnhancedScriptBeat, EnhancedScriptResult, QualityScore } from "@/types/script";
import { findTextRange } from "@/lib/story/textHighlighting";

const DETAIL_GUIDANCE: Record<ScriptDetailLevel, { minBeats: number; maxBeats: number; minWords: number; maxWords: number; description: string; }> = {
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

async function buildScriptPrompt(
  storyText: string,
  detailLevel: ScriptDetailLevel,
  representationLabel: string,
  tone?: string,
  enhanced = false
) {
  const detail = DETAIL_GUIDANCE[detailLevel];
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
 * Calculate a simple quality score based on beat content
 */
function calculateQualityScore(beat: ScriptBeat): QualityScore {
  return {
    completeness: beat.summary && beat.summary.length > 50 ? 0.9 : 0.6,
    coherence: beat.dialogue ? 0.85 : 0.7,
    visualClarity: beat.cameraHint ? 0.9 : 0.6,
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
  const detailLevel = options?.detailLevel || "medium";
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

  try {
    const responseText = await safeGenerateContent(storyText, createPrompt, {
      modelKey: "story_script",
      logPrefix: "[generateScript]",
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
          tone: options?.tone
        }
      );
    }

    if (enhanced) {
      return normalizeEnhancedScriptResult(parseJsonFromText(responseText), detailLevel, storyText);
    } else {
      return normalizeScriptResult(parseJsonFromText(responseText), detailLevel);
    }
  } catch (error) {
    throw error;
  }
}
