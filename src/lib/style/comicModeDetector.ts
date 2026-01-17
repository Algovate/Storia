import { buildContentArray } from "../ai/config";
import { unifiedAI as genAI } from "../ai/unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { getTemplate, buildPrompt } from "../ai/story/templateUtils";

/**
 * Comic Mode Detection Result
 */
export interface ComicModeDetectionResult {
  mode: "normal" | "action" | "industrial";
  confidence: number; // 0.0 to 1.0
  reason: string;
}

/**
 * Detect comic mode based on story text content
 * Analyzes the story to determine if it should use "normal", "action", or "industrial" mode
 */
export async function detectComicMode(storyText: string): Promise<ComicModeDetectionResult> {
  const template = await getTemplate('comicModeDetector');
  const prompt = buildPrompt(template, {
    storyText: storyText
  });

  try {
    const contents = buildContentArray(prompt);
    const response = await genAI.models.generateContent({
      model: getEffectiveModel("comic_mode_detection", "text"),
      contents,
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = response.text || "";

    if (!text.trim()) {
      console.error("Failed to detect comic mode: Empty response");
      // Default to normal mode if detection fails
      return {
        mode: "normal",
        confidence: 0.5,
        reason: "检测失败，使用默认模式",
      };
    }

    const result = JSON.parse(text) as ComicModeDetectionResult;

    // Validate result
    if (!result.mode || !["normal", "action", "industrial"].includes(result.mode)) {
      console.error("Invalid comic mode detection result:", result);
      return {
        mode: "normal",
        confidence: 0.5,
        reason: "检测结果无效，使用默认模式",
      };
    }

    // Validate confidence
    if (typeof result.confidence !== "number" || result.confidence < 0 || result.confidence > 1) {
      result.confidence = 0.5;
    }

    // Ensure reason exists
    if (!result.reason) {
      result.reason = result.mode === "action"
        ? "检测到大量动作元素"
        : result.mode === "industrial"
          ? "检测到工业/商业内容"
          : "检测到日常叙事风格";
    }

    return result;
  } catch (error) {
    console.error("Failed to detect comic mode:", error);
    // Default to normal mode on error
    return {
      mode: "normal",
      confidence: 0.5,
      reason: "检测过程出错，使用默认模式",
    };
  }
}

/**
 * Available comic modes with descriptions
 */
export const COMIC_MODES = [
  {
    value: "normal",
    label: "标准",
    icon: "📖",
    description: "日常叙事、对话为主、情感表达",
    style: "精细画面，丰富细节"
  },
  {
    value: "action",
    label: "动作",
    icon: "⚡",
    description: "战斗、动作、机甲、爆炸场景",
    style: "动态构图，特效增强"
  },
  {
    value: "industrial",
    label: "工业",
    icon: "🏭",
    description: "快速分镜、商业展示、教程说明",
    style: "简洁线条，高可读性"
  },
] as const;

export type ComicMode = typeof COMIC_MODES[number]["value"];
