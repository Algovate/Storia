import { genAI, MODEL_CONFIG } from "./gemini";

/**
 * Comic Mode Detection Result
 */
export interface ComicModeDetectionResult {
  mode: "normal" | "action";
  confidence: number; // 0.0 to 1.0
  reason: string;
}

/**
 * Detect comic mode based on story text content
 * Analyzes the story to determine if it should use "normal" or "action" mode
 */
export async function detectComicMode(storyText: string): Promise<ComicModeDetectionResult> {
  const prompt = `你是一个专业的漫画内容分析师。请分析以下故事内容，判断它应该使用哪种漫画模式。

故事内容：
${storyText}

请以 JSON 格式输出，格式如下：
{
  "mode": "normal" 或 "action",
  "confidence": 0.0 到 1.0 之间的数字（表示置信度），
  "reason": "判断理由（简短说明）"
}

判断标准：
- "action" 模式：如果故事包含大量动作、战斗、机甲、武器、爆炸、快速移动、激烈冲突等元素
- "normal" 模式：如果故事主要是日常叙事、生活向、轻剧情、对话为主、情感表达等内容

要求：
1. 仔细分析故事中的动作密集度、战斗场景、机甲/武器等关键词
2. 评估动作强度和激烈程度
3. 根据故事整体风格做出判断
4. 只输出 JSON，不要其他解释`;

  try {
    const response = await genAI.models.generateContent({
      model: MODEL_CONFIG.comicModeDetection,
      contents: prompt,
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
    if (!result.mode || !["normal", "action"].includes(result.mode)) {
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
      result.reason = result.mode === "action" ? "检测到大量动作元素" : "检测到日常叙事风格";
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
