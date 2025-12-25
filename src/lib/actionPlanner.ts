import { GoogleGenAI } from "@google/genai";

const TEXT_MODEL = process.env.TEXT_MODEL || "gemini-2.0-flash-exp";
const genAI = new GoogleGenAI({ apiKey: process.env.LLM_API_KEY || "" });

/**
 * Action Semantic Analysis Result
 */
export interface ActionSemantic {
  category: string; // e.g., "mecha_combat", "melee_attack", "ranged_attack", "movement"
  phase: string; // e.g., "windup", "impact", "follow_through", "recovery"
  intensity: "low" | "medium" | "high";
  camera: string; // e.g., "dynamic_close", "wide_angle", "low_angle", "bird_eye"
  fx_profile: string; // e.g., "impact_heavy", "speed_light", "explosion_large"
}

/**
 * Analyze action text to extract semantic information for Action Comic Mode
 * This enhances the action description with comic-specific metadata
 */
export async function analyzeActionSemantic(
  action: string,
  comicMode: string
): Promise<ActionSemantic | null> {
  // Only analyze for action mode
  if (comicMode !== "action") {
    return null;
  }

  const prompt = `你是一个专业的动作漫画分析师。请分析以下动作描述，提取动作的语义信息。

动作描述：${action}

请以 JSON 格式输出，格式如下：
{
  "category": "动作类别（如：mecha_combat、melee_attack、ranged_attack、movement、jump、defense等）",
  "phase": "动作阶段（如：windup蓄力、impact冲击、follow_through跟随、recovery恢复等）",
  "intensity": "强度（low/medium/high）",
  "camera": "镜头建议（如：dynamic_close动态特写、wide_angle广角、low_angle低角度、bird_eye鸟瞰等）",
  "fx_profile": "特效配置（如：impact_heavy重冲击、speed_light轻速度线、explosion_large大爆炸、energy_glow能量光效等）"
}

要求：
1. 根据动作类型选择合适的类别和阶段
2. 根据动作激烈程度判断强度
3. 推荐最能表现动作张力的镜头角度
4. 推荐适合的特效配置
5. 只输出 JSON，不要其他解释`;

  try {
    const response = await genAI.models.generateContent({
      model: TEXT_MODEL,
      contents: prompt,
    });

    const text = response.text || "";

    // Extract JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error("Failed to parse action semantic: Invalid response format");
      return null;
    }

    const result = JSON.parse(jsonMatch[0]) as ActionSemantic;

    // Validate result
    if (!result.category || !result.phase || !result.intensity || !result.camera || !result.fx_profile) {
      console.error("Invalid action semantic structure:", result);
      return null;
    }

    // Validate intensity
    if (!["low", "medium", "high"].includes(result.intensity)) {
      result.intensity = "medium";
    }

    return result;
  } catch (error) {
    console.error("Failed to analyze action semantic:", error);
    return null;
  }
}

