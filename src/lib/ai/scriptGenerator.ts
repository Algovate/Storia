import { buildContentArray } from "../geminiConfig";
import { unifiedAI as genAI } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { sanitizeContent } from "./contentSanitizer";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "./safetySettings";
import { parseJsonFromText } from "./jsonUtils";
import { getRepresentationTypeLabel, type RepresentationType } from "@/lib/style/profiles";
import type { ScriptBeat, ScriptDetailLevel, ScriptResult } from "@/types/script";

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
  tone?: string
) {
  const detail = DETAIL_GUIDANCE[detailLevel];
  const toneLine = tone ? `语气：${tone}` : "语气：保持原始故事氛围。";
  return `你是一个专业的剧本拆解师。请根据以下故事内容输出一个可供视觉分镜参考的剧本 beats 列表。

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
      "reference": "可直接用作 evidenceRefs 的原文片段（60-90 字）",
      "cameraHint": "可选：建议使用的景别/构图关键词（如：close-up, wide, 逆光）",
      "note": "可选：对分镜/节奏的额外提示"
    }
  ]
}

细节等级：${detailLevel}（${detail.description}）  
要求 ${detail.minBeats}-${detail.maxBeats} 个 beats，每个 summary 保持 ${detail.minWords}-${detail.maxWords} 字，必须包含 reference 片段；dialogue 和 summary 可以互补但不要重复。`;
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

function normalizeScriptResult(parsed: unknown, detailLevel: ScriptDetailLevel): ScriptResult {
  const raw = parsed as { scriptText?: unknown; beats?: unknown; detailLevel?: unknown };
  const beatsArray = Array.isArray(raw?.beats) ? raw!.beats : [];
  const beats = beatsArray.map((beat, index) => normalizeBeat(beat, index));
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
  }
): Promise<ScriptResult> {
  const detailLevel = options?.detailLevel || "medium";
  const representationLabel = options?.representationType
    ? getRepresentationTypeLabel(options.representationType)
    : "通用";
  const prompt = buildScriptPrompt(
    storyText,
    detailLevel,
    representationLabel,
    options?.tone
  );

  try {
    const response = await requestScript(prompt);
    const text = response.text || "";
    if (!text.trim()) {
      throw new Error("Empty script response");
    }
    return normalizeScriptResult(parseJsonFromText(text), detailLevel);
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
        options?.tone
      );
      const retryResponse = await requestScript(sanitizedPrompt);
      const retryText = retryResponse.text || "";
      if (!retryText.trim()) {
        throw new Error("Empty script response after sanitization");
      }
      return normalizeScriptResult(parseJsonFromText(retryText), detailLevel);
    }
    throw err;
  }
}
