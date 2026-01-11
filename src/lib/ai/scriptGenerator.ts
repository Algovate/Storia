import { buildContentArray } from "../geminiConfig";
import { unifiedAI as genAI } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { sanitizeContent } from "./contentSanitizer";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "./safetySettings";
import { parseJsonFromText } from "./jsonUtils";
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

function buildScriptPrompt(
  storyText: string,
  detailLevel: ScriptDetailLevel,
  representationLabel: string,
  tone?: string,
  enhanced = false
) {
  const detail = DETAIL_GUIDANCE[detailLevel];
  const toneLine = tone ? `语气：${tone}` : "语气：保持原始故事氛围。";

  const basePrompt = `你是一个专业的剧本拆解师。请根据以下故事内容输出一个可供视觉分镜参考的剧本 beats 列表。

故事内容：
${storyText}

表现类型：${representationLabel}
${toneLine}

输出结构说明：
{
  "scriptText": "一句话概括 + 各 beat 之间的过渡（用于给 parseStory 参考）",
  "beats": [
    {
      "id": "beat-01",
      "title": "片段标题，简短有冲击力",
      "summary": "60-120 字描述视觉画面、动作、内心与对话",
      "dialogue": "角色：具体台词（可选）",
      "emotion": "角色情绪标签（如：紧张、愤怒、释然）",
      "reference": "从原文中提取的完整片段（60-120字），必须是原文的连续文本，用于定位",
      "cameraHint": "可选：建议使用的景别/构图关键词（如：close-up, wide, 逆光）",
      "note": "可选：对分镜/节奏的额外提示"${enhanced ? `,
      "qualityScore": {
        "completeness": 0.9,  // 0-1: 信息完整度（是否足够生成场景）
        "coherence": 0.85,    // 0-1: 连贯性（对话和描述是否一致）
        "visualClarity": 0.9  // 0-1: 视觉清晰度（是否有明确的镜头提示）
      }` : ''}
    }
  ]
}

细节等级：${detailLevel}（${detail.description}）  
要求 ${detail.minBeats}-${detail.maxBeats} 个 beats，每个 summary 保持 ${detail.minWords}-${detail.maxWords} 字。

${enhanced ? `
**重要**：reference 字段必须是从原文中精确复制的连续文本片段，不要改写或总结，这将用于定位 beat 在原文中的位置。
确保每个 beat 都包含 qualityScore 评分。` : `
必须包含 reference 片段；dialogue 和 summary 可以互补但不要重复。`}`;

  return basePrompt;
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
      visualClarity: toNumber(rawQuality.cameraHint, 0.7),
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
    if (!beat.summary || beat.summary.trim().length < 40) {
      issues.push('summary 过短（至少需要40字符）');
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

async function requestScript(prompt: string) {
  const parts = buildContentArray(prompt);
  const contents = [{ parts }];
  return genAI.models.generateContent({
    model: getEffectiveModel("story_script", "text"),
    contents,
    config: {
      responseMimeType: "application/json",
      safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
    },
  });
}

export async function generateScript(
  storyText: string,
  options?: {
    detailLevel?: ScriptDetailLevel;
    tone?: string;
    representationType?: RepresentationType;
    enhanced?: boolean; // Request enhanced output with quality scores
    episodeId?: string; // For audit logging
  }
): Promise<ScriptResult | EnhancedScriptResult> {
  const detailLevel = options?.detailLevel || "medium";
  const enhanced = options?.enhanced ?? false;
  const representationLabel = options?.representationType
    ? getRepresentationTypeLabel(options.representationType)
    : "通用";
  const prompt = buildScriptPrompt(
    storyText,
    detailLevel,
    representationLabel,
    options?.tone,
    enhanced
  );

  try {
    const response = await requestScript(prompt);
    const text = response.text || "";

    // Audit Logging
    if (options?.episodeId) {
      const { logDirectorAudit } = await import("@/lib/audit/directorAudit");
      logDirectorAudit({
        episodeId: options.episodeId,
        type: "story_director",
        action: "generate_script",
        input: prompt,
        output: text, // Log raw output for debugging/audit
        metadata: {
          detailLevel,
          enhanced,
          tone: options?.tone
        }
      });
    }

    if (!text.trim()) {
      throw new Error("Empty script response");
    }

    if (enhanced) {
      return normalizeEnhancedScriptResult(parseJsonFromText(text), detailLevel, storyText);
    } else {
      return normalizeScriptResult(parseJsonFromText(text), detailLevel);
    }
  } catch (error) {
    const err = error as Error;
    if (
      err.message?.includes("PROHIBITED_CONTENT") ||
      err.message?.includes("Empty response")
    ) {
      const sanitizedText = await sanitizeContent(storyText);
      const sanitizedPrompt = buildScriptPrompt(
        sanitizedText,
        detailLevel,
        representationLabel,
        options?.tone,
        enhanced
      );
      const retryResponse = await requestScript(sanitizedPrompt);
      const retryText = retryResponse.text || "";
      if (!retryText.trim()) {
        throw new Error("Empty script response after sanitization");
      }

      if (enhanced) {
        return normalizeEnhancedScriptResult(parseJsonFromText(retryText), detailLevel, sanitizedText);
      } else {
        return normalizeScriptResult(parseJsonFromText(retryText), detailLevel);
      }
    }
    throw err;
  }
}
