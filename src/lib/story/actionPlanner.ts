import { buildContentArray } from "../ai/config";
import { unifiedAI as genAI } from "../ai/unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { getTemplate, buildPrompt } from "../ai/story/templateUtils";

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
 * Analyze action text to extract semantic information for Action Comic preset
 * This enhances the action description with action-focused metadata
 */
export async function analyzeActionSemantic(
  action: string,
  stylePreset: string | null | undefined
): Promise<ActionSemantic | null> {
  // Only analyze for action mode
  if (stylePreset !== "action") {
    return null;
  }

  const template = await getTemplate('actionPlanner');
  const prompt = buildPrompt(template, {
    action: action
  });

  try {
    const contents = buildContentArray(prompt);
    const response = await genAI.models.generateContent({
      model: getEffectiveModel("action_analysis", "text"),
      contents,
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = response.text || "";

    if (!text.trim()) {
      console.error("Failed to parse action semantic: Empty response");
      return null;
    }

    const result = JSON.parse(text) as ActionSemantic;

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
