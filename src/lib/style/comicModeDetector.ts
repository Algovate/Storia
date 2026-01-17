import { buildContentArray } from "../ai/config";
import { unifiedAI as genAI } from "../ai/unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";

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
  const prompt = `你是一个专业的漫画内容分析师。请分析以下故事内容，判断它应该使用哪种漫画模式。

故事内容：
${storyText}

请以 JSON 格式输出，格式如下：
{
  "mode": "normal" 或 "action" 或 "industrial",
  "confidence": 0.0 到 1.0 之间的数字（表示置信度），
  "reason": "判断理由（简短说明）"
}

判断标准：
- "action" 模式：如果故事包含大量动作、战斗、机甲、武器、爆炸、快速移动、激烈冲突等元素
- "industrial" 模式：如果故事是工作流说明、产品演示、教程、商业展示、或需要快速生产的分镜稿（优先可读性，简洁画面）
- "normal" 模式：如果故事主要是日常叙事、生活向、轻剧情、对话为主、情感表达等内容

要求：
1. 仔细分析故事中的动作密集度、战斗场景、机甲/武器等关键词
2. 评估是否为商业/工业内容需要快速生产
3. 根据故事整体风格做出判断
4. 只输出 JSON，不要其他解释`;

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
