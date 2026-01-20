import {
  buildContentArray,
} from "./config";
import { unifiedAI as genAI } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { sanitizeContent } from "./contentSanitizer";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "./safetySettings";
import type { ScriptBeat, ScriptDetailLevel } from "@/types/script";
import { logger } from "@/lib/infra/logger";
import type { RepresentationType } from "@/lib/style/profiles";
import { analyzeCharacters, type AnalyzeCharactersOptions } from "./story/characterAnalysis";
import { analyzeItems, type AnalyzeItemsOptions } from "@/lib/ai/story/itemAnalysis";
import { splitScenes, type SplitScenesOptions } from "./story/sceneSegmentation";
import { generatePanelsForScene, type GeneratePanelsOptions } from "./story/panelGeneration";
import { buildEnhancedPrompt } from "@/lib/story/templates.server";
import { getTemplate, buildPrompt } from "./story/templateUtils";

import type { SeriesContext, SeriesContextCharacter, SeriesContextLocation } from "./story/types";
export type { SeriesContext, SeriesContextCharacter, SeriesContextLocation };

// Assuming ParsedStoryData and ScriptResult are defined elsewhere or will be defined.
// For the purpose of this edit, I'll add placeholder types if they don't exist in the provided context.
// If they exist in the full document, this would be redundant.
// type ParsedStoryData = any; // Placeholder
// type ScriptResult = any; // Placeholder

export async function parseStory(
  storyText: string,
  options?: {
    narrationPreference?: "auto" | "low" | "none";
    targetDuration?: number;
    panelCountRange?: { min: number; max: number };
    representationType?: RepresentationType;
    seriesContext?: SeriesContext;
    scriptText?: string;
    scriptBeats?: ScriptBeat[];
    scriptDetailLevel?: ScriptDetailLevel;
    editingBuffer?: number;
  }
) {
  logger.info("[parseStory] Starting decoupled story parsing...");

  // Step 1 & 2: Analyze Characters and Items in Parallel
  const charOptions: AnalyzeCharactersOptions = { seriesContext: options?.seriesContext };
  const itemOptions: AnalyzeItemsOptions = { seriesContext: options?.seriesContext };

  const [characters, items] = await Promise.all([
    analyzeCharacters(storyText, charOptions),
    analyzeItems(storyText, itemOptions)
  ]);

  logger.info(`[parseStory] Analyzed ${characters.length} characters and ${items.length} items.`);

  // Step 3: Split Scenes
  // Use scriptText as input context if available, but splitScenes primary input is "storyText".
  // Note: legacy parseStory used storyText input.
  const splitOptions: SplitScenesOptions = {
    characters: characters,
    targetDuration: options?.targetDuration,
    representationType: options?.representationType,
    scriptDetailLevel: options?.scriptDetailLevel,
    scriptBeats: options?.scriptBeats
  };

  const scenes = await splitScenes(storyText, splitOptions);
  logger.info(`[parseStory] Split into ${scenes.length} scenes. Target Duration: ${options?.targetDuration}`); // Added Log

  // Step 4: Generate Panels for each scene with Concurrency Limit
  // Use runConcurrentMapped to limit concurrency (e.g. 3) to avoid rate limits while speeding up
  const { runConcurrentMapped } = await import("@/lib/infra/utils");
  const sceneCount = scenes.length;

  const scenesWithPanels = await runConcurrentMapped(scenes, 3, async (scene, index) => {
    logger.info(`[parseStory] Generating panels for scene ${index + 1}/${sceneCount}: ${scene.name}`);

    const panelOptions: GeneratePanelsOptions = {
      characters: characters,
      representationType: options?.representationType,
      narrationPreference: options?.narrationPreference,
      targetDuration: options?.targetDuration,
      sceneCount: sceneCount,
      scriptText: options?.scriptText,
      scriptBeats: options?.scriptBeats,
      scriptDetailLevel: options?.scriptDetailLevel,
      storyText: storyText, // Pass storyText for beat filtering
      sceneIndex: index, // Pass scene index for progress display
      totalScenes: sceneCount, // Pass total scenes for progress display
    };

    try {
      const panels = await generatePanelsForScene(scene, panelOptions);

      const normalizedPanels = panels.map(p => {
        if (options?.narrationPreference === 'none' && p.narration) {
          delete p.narration;
        }
        return p;
      });

      // Log panel count summary for each scene
      logger.info(`[parseStory] 场景 ${index + 1}/${sceneCount} "${scene.name}"：已生成 ${normalizedPanels.length} 个分镜`);

      return {
        ...scene,
        panels: normalizedPanels
      };
    } catch (e) {
      logger.error(`[parseStory] Failed to generate panels for scene ${scene.name}`, e);
      return { ...scene, panels: [] };
    }
  });

  return {
    characters,
    items,
    scenes: scenesWithPanels
  };
}
export interface SeriesTemplateConstraints {
  structure?: string | null; // JSON string of scene structure
  requiredCharacters?: string | null; // JSON string of required character names
  forbiddenElements?: string | null; // JSON string of forbidden elements
  toneGuidance?: string | null;
}

export interface StoryGenerationOptions {
  genre?: string;
  length?: string;
  representationType?: string;
  templateConstraints?: SeriesTemplateConstraints; // Series story template constraints
}

export async function generateStory(
  prompt: string,
  options?: StoryGenerationOptions
): Promise<string> {
  const { systemPrompt } = await buildEnhancedPrompt(prompt, options);

  const contents = buildContentArray(systemPrompt);

  const response = await genAI.models.generateContent({
    model: getEffectiveModel("story_generation", "text"),
    contents,
    config: {
      safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
    },
  });

  const text = response.text || "";
  if (!text.trim()) {
    logger.error("[generateStory] Empty response from AI");
    throw new Error("Failed to generate story: Empty response");
  }

  return text.trim();
}


export async function improveStory(
  currentText: string,
  instruction: string
): Promise<string> {
  const template = await getTemplate('improveStory');
  const systemPrompt = buildPrompt(template, {
    currentText: currentText,
    instruction: instruction
  });

  const contents = buildContentArray(systemPrompt);

  const response = await genAI.models.generateContent({
    model: getEffectiveModel("story_improvement", "text"),
    contents,
    config: {
      safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
    },
  });

  const text = response.text || "";
  if (!text.trim()) {
    logger.error("[improveStory] Empty response from AI");
    throw new Error("Failed to improve story: Empty response");
  }

  return text.trim();
}

/**
 * Assess action description quality
 */
export interface ActionQualityAssessment {
  score: number; // 0-1
  needsExpansion: boolean;
  reasons: string[];
}

export function assessActionQuality(action: string): ActionQualityAssessment {
  let score = 1.0;
  const reasons: string[] = [];

  if (!action || action.trim().length === 0) {
    return {
      score: 0,
      needsExpansion: true,
      reasons: ['Action 描述为空']
    };
  }

  const actionLength = action.trim().length;

  // Length check
  if (actionLength < 50) {
    score -= 0.3;
    reasons.push('描述过短（少于50字符）');
  } else if (actionLength < 100) {
    score -= 0.1;
    reasons.push('描述较短（少于100字符）');
  }

  // Visual detail check
  const visualKeywords = ['眼神', '表情', '动作', '光影', '色彩', '构图', '肢体', '微表情', '姿态', '手势'];
  const hasVisual = visualKeywords.some(k => action.includes(k));
  if (!hasVisual) {
    score -= 0.2;
    reasons.push('缺少视觉细节关键词');
  }

  // Motion description check
  const motionKeywords = ['转身', '注视', '移动', '走近', '挥手', '抬头', '低头', '点头', '摇头', '行走', '奔跑', '跳跃'];
  const hasMotion = motionKeywords.some(k => action.includes(k));
  if (!hasMotion && actionLength < 100) {
    score -= 0.2;
    reasons.push('缺少运动描述');
  }

  // Scene/atmosphere check
  const atmosphereKeywords = ['氛围', '气氛', '环境', '背景', '光线', '阴影', '色调'];
  const hasAtmosphere = atmosphereKeywords.some(k => action.includes(k));
  if (!hasAtmosphere && actionLength < 150) {
    score -= 0.1;
    reasons.push('缺少氛围描述');
  }

  // Clamp score to [0, 1]
  score = Math.max(0, Math.min(1, score));

  return {
    score,
    needsExpansion: score < 0.7,
    reasons: reasons.length > 0 ? reasons : []
  };
}

/**
 * Template-based action expansion (fallback when AI expansion fails)
 */
function expandWithTemplate(
  action: string,
  context?: {
    emotion?: string;
    dialogue?: string;
    setting?: string;
    characters?: string[];
  }
): string {
  const templates = {
    dialogue: '画面聚焦在说话角色的面部，${emotion}的表情，${action}',
    action: '角色${action}，背景保持简洁，突出主体动作',
    emotion: '通过${emotion}的肢体语言和微表情传达情绪，${action}',
    setting: '在${setting}的环境中，${action}'
  };

  // Select template based on context
  if (context?.dialogue) {
    return templates.dialogue
      .replace('${emotion}', context.emotion || '自然')
      .replace('${action}', action);
  }

  if (context?.emotion && !context.dialogue) {
    return templates.emotion
      .replace('${emotion}', context.emotion)
      .replace('${action}', action);
  }

  if (context?.setting) {
    return templates.setting
      .replace('${setting}', context.setting)
      .replace('${action}', action);
  }

  // Default: simple action template
  return templates.action.replace('${action}', action);
}

/**
 * Expand a panel's action description with visual details
 */
export async function expandPanelAction(
  currentAction: string,
  context?: {
    characters?: string[];
    dialogue?: string;
    setting?: string;
    sanitizationConfig?: {
      episode?: import("@/types/episode").EpisodeSanitizationConfig | null;
      series?: import("@/types/episode").SeriesSanitizationConfig | null;
    };
    progressInfo?: {
      current: number;
      total: number;
    };
  }
): Promise<string> {
  const contextStr = context ? `
  相关上下文：
  - 场景环境：${context.setting || "未知"}
  - 登场角色：${context.characters?.join(", ") || "未知"}
  - 角色台词：${context.dialogue || "无"}
  ` : "";

  const template = await getTemplate('expandPanelAction');
  const systemPrompt = buildPrompt(template, {
    currentAction: currentAction,
    contextStr: contextStr
  });


  const contents = buildContentArray(systemPrompt);

  try {
    // Build business description for feedback
    let businessDescription = "正在扩展动作描述";
    if (context?.progressInfo) {
      businessDescription = `正在扩展动作描述 ${context.progressInfo.current}/${context.progressInfo.total}`;
    }

    const response = await genAI.models.generateContent({
      model: getEffectiveModel("story_improvement", "text"),
      contents,
      config: {
        safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
      }
    }, {
      caller: "[expandAction]",
      businessDescription,
    });



    // Check for prompt blocking before processing candidates
    if (response.promptFeedback?.blockReason) {
      logger.warn(`[expandPanelAction] Content blocked: ${response.promptFeedback.blockReason}`);
      throw new Error(`Content blocked by safety filters (${response.promptFeedback.blockReason}). Please adjust the action description.`);
    }

    const text = response.text || "";
    if (!text.trim()) {
      logger.error("[expandPanelAction] Empty response received. Full response:", { response: JSON.stringify(response, null, 2) });
      const candidate = response.candidates?.[0];
      logger.error("[expandPanelAction] Candidate details:", {
        finishReason: candidate?.finishReason,
        safetyRatings: candidate?.safetyRatings,
        content: candidate?.content
      });
      throw new Error(`Failed to expand action: Empty response (Finish Reason: ${response.candidates?.[0]?.finishReason || 'Unknown'})`);
    }

    return text.trim();
  } catch (error) {
    const err = error as Error;
    // Retry logic for safety blocks or empty responses
    if (err.message?.includes("blocked") || err.message?.includes("Empty response") || err.message?.includes("PROHIBITED_CONTENT")) {
      // Check if sanitization is enabled
      const { getEffectiveSanitizationConfig } = await import("./contentSanitizer");
      const effectiveSanitizeConfig = getEffectiveSanitizationConfig(
        context?.sanitizationConfig?.episode,
        context?.sanitizationConfig?.series
      );
      const { enabled: sanitizeEnabled } = effectiveSanitizeConfig;

      if (!sanitizeEnabled) {
        logger.warn("[expandPanelAction] Content blocked but sanitization is disabled, cannot retry");
        throw error;
      }

      logger.warn("[expandPanelAction] Content issue detected. Attempting to sanitize and retry...");

      try {
        // Sanitize the input action
        const sanitizedAction = await sanitizeContent(
          currentAction,
          context?.sanitizationConfig?.episode,
          context?.sanitizationConfig?.series
        );
        if (sanitizedAction === currentAction) {
          logger.info("[expandPanelAction] Sanitized text is identical to original.");
        }

        // Re-build prompt with sanitized content
        const contextStr = context ? `
            相关上下文：
            - 场景环境：${context.setting || "未知"}
            - 登场角色：${context.characters?.join(", ") || "未知"}
            - 角色台词：${context.dialogue || "无"}
            ` : "";

        const retryPrompt = buildPrompt(template, {
          currentAction: sanitizedAction,
          contextStr: contextStr
        });

        const retryContents = buildContentArray(retryPrompt);

        // Build business description for retry
        let retryBusinessDescription = "正在扩展动作描述（重试）";
        if (context?.progressInfo) {
          retryBusinessDescription = `正在扩展动作描述 ${context.progressInfo.current}/${context.progressInfo.total}（重试）`;
        }

        const retryResponse = await genAI.models.generateContent({
          model: getEffectiveModel("story_improvement", "text"),
          contents: retryContents,
          config: {
            safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
          }
        }, {
          caller: "[expandAction]",
          businessDescription: retryBusinessDescription,
        });

        const retryText = retryResponse.text || "";
        if (!retryText.trim()) {
          if (retryResponse.promptFeedback?.blockReason) {
            throw new Error(`Retry failed: Content blocked (${retryResponse.promptFeedback.blockReason})`);
          }
          throw new Error("Retry failed: Empty response");
        }
        return retryText.trim();

      } catch (retryError) {
        logger.error("[expandPanelAction] Retry failed:", retryError as Error);
        // Fallback to template expansion if retry fails
        if (retryError instanceof Error && retryError.message.includes("blocked")) {
          logger.warn("[expandPanelAction] Content blocked, using template expansion fallback");
          return expandWithTemplate(currentAction, context);
        }
        throw new Error(`Action expansion failed: Content may violate safety policies. (${(retryError as Error).message})`);
      }
    }

    // If error is not related to content blocking, try template fallback as last resort
    if (!err.message?.includes("blocked") && !err.message?.includes("PROHIBITED_CONTENT")) {
      logger.warn("[expandPanelAction] AI expansion failed with non-blocking error, using template fallback:", err.message);
      return expandWithTemplate(currentAction, context);
    }

    logger.error("[expandPanelAction] Error calling Gemini API:", error as Error);
    throw error;
  }
}

/**
 * Expand panel action if quality assessment indicates it's needed
 */
export async function expandPanelActionIfNeeded(
  currentAction: string,
  context?: {
    characters?: string[];
    dialogue?: string;
    setting?: string;
    sanitizationConfig?: {
      episode?: import("@/types/episode").EpisodeSanitizationConfig | null;
      series?: import("@/types/episode").SeriesSanitizationConfig | null;
    };
    progressInfo?: {
      current: number;
      total: number;
    };
  }
): Promise<string> {
  const assessment = assessActionQuality(currentAction);

  if (assessment.needsExpansion) {
    logger.debug(`[expandPanelActionIfNeeded] 自动扩展 action (质量评分: ${assessment.score.toFixed(2)}, 原因: ${assessment.reasons.join(', ')})`);
    try {
      return await expandPanelAction(currentAction, context);
    } catch (error) {
      logger.warn("[expandPanelActionIfNeeded] AI 扩展失败，使用模板扩展", error as Error);
      return expandWithTemplate(currentAction, context);
    }
  }

  return currentAction;
}

/**
 * Batch expand multiple panel actions in a single AI call
 * Returns a map of panel index to expanded action
 */
export async function expandPanelActionsBatch(
  panels: Array<{
    action: string;
    characters?: string[] | null;
    dialogue?: string | null;
    setting?: string | null;
  }>,
  options?: {
    sanitizationConfig?: {
      episode?: import("@/types/episode").EpisodeSanitizationConfig | null;
      series?: import("@/types/episode").SeriesSanitizationConfig | null;
    };
  }
): Promise<Map<number, string>> {
  if (panels.length === 0) {
    return new Map();
  }

  // Build panels list string for prompt
  const panelsList = panels.map((panel, index) => {
    const panelNum = index + 1;
    const contextStr = `
  - 场景环境：${panel.setting || "未知"}
  - 登场角色：${panel.characters?.join(", ") || "未知"}
  - 角色台词：${panel.dialogue || "无"}`;

    return `分镜 ${panelNum}：
  原描述：${panel.action}
  相关上下文：${contextStr}`;
  }).join("\n\n");

  const template = await getTemplate('expandPanelActionsBatch');
  const systemPrompt = buildPrompt(template, {
    panelsList: panelsList
  });

  const contents = buildContentArray(systemPrompt);

  try {
    const response = await genAI.models.generateContent({
      model: getEffectiveModel("story_improvement", "text"),
      contents,
      config: {
        safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
      }
    }, {
      caller: "[expandActionsBatch]",
      businessDescription: `正在批量扩展动作描述 (${panels.length}个分镜)`,
    });

    // Check for prompt blocking
    if (response.promptFeedback?.blockReason) {
      logger.warn(`[expandPanelActionsBatch] Content blocked: ${response.promptFeedback.blockReason}`);
      throw new Error(`Content blocked by safety filters (${response.promptFeedback.blockReason})`);
    }

    const text = response.text || "";
    if (!text.trim()) {
      logger.error("[expandPanelActionsBatch] Empty response received");
      throw new Error("Failed to expand actions: Empty response");
    }

    // Parse JSON response
    let parsedResult: Record<string, string>;
    try {
      // Try to extract JSON from the response (might have markdown code blocks)
      const jsonMatch = text.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/) || text.match(/(\{[\s\S]*\})/);
      const jsonStr = jsonMatch ? jsonMatch[1] : text;
      parsedResult = JSON.parse(jsonStr);
    } catch (parseError) {
      logger.error("[expandPanelActionsBatch] Failed to parse JSON response", {
        error: parseError,
        response: text.substring(0, 500)
      });
      throw new Error(`Failed to parse AI response as JSON: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
    }

    // Convert to Map<index, expandedAction>
    const resultMap = new Map<number, string>();
    for (let i = 0; i < panels.length; i++) {
      const panelKey = `panel_${i + 1}`;
      const expandedAction = parsedResult[panelKey];
      
      if (expandedAction && typeof expandedAction === 'string' && expandedAction.trim()) {
        resultMap.set(i, expandedAction.trim());
      } else {
        logger.warn(`[expandPanelActionsBatch] Missing or invalid result for ${panelKey}, using original action`);
        // Fallback to original action if result is missing
        resultMap.set(i, panels[i].action);
      }
    }

    return resultMap;
  } catch (error) {
    const err = error as Error;
    
    // If error is related to content blocking, try sanitization if enabled
    if (err.message?.includes("blocked") || err.message?.includes("PROHIBITED_CONTENT")) {
      const { getEffectiveSanitizationConfig } = await import("./contentSanitizer");
      const effectiveSanitizeConfig = getEffectiveSanitizationConfig(
        options?.sanitizationConfig?.episode,
        options?.sanitizationConfig?.series
      );
      const { enabled: sanitizeEnabled } = effectiveSanitizeConfig;

      if (sanitizeEnabled) {
        logger.warn("[expandPanelActionsBatch] Content issue detected. Attempting to sanitize and retry...");
        
        try {
          const { sanitizeContent } = await import("./contentSanitizer");
          
          // Sanitize all panel actions
          const sanitizedPanels = await Promise.all(
            panels.map(async (panel) => ({
              ...panel,
              action: await sanitizeContent(
                panel.action,
                options?.sanitizationConfig?.episode,
                options?.sanitizationConfig?.series
              )
            }))
          );

          // Rebuild prompt with sanitized content
          const sanitizedPanelsList = sanitizedPanels.map((panel, index) => {
            const panelNum = index + 1;
            const contextStr = `
  - 场景环境：${panel.setting || "未知"}
  - 登场角色：${panel.characters?.join(", ") || "未知"}
  - 角色台词：${panel.dialogue || "无"}`;

            return `分镜 ${panelNum}：
  原描述：${panel.action}
  相关上下文：${contextStr}`;
          }).join("\n\n");

          const retryPrompt = buildPrompt(template, {
            panelsList: sanitizedPanelsList
          });

          const retryContents = buildContentArray(retryPrompt);

          const retryResponse = await genAI.models.generateContent({
            model: getEffectiveModel("story_improvement", "text"),
            contents: retryContents,
            config: {
              safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
            }
          }, {
            caller: "[expandActionsBatch]",
            businessDescription: `正在批量扩展动作描述（重试）(${panels.length}个分镜)`,
          });

          const retryText = retryResponse.text || "";
          if (!retryText.trim()) {
            throw new Error("Retry failed: Empty response");
          }

          // Parse retry response
          const jsonMatch = retryText.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/) || retryText.match(/(\{[\s\S]*\})/);
          const jsonStr = jsonMatch ? jsonMatch[1] : retryText;
          const parsedResult = JSON.parse(jsonStr);

          const resultMap = new Map<number, string>();
          for (let i = 0; i < panels.length; i++) {
            const panelKey = `panel_${i + 1}`;
            const expandedAction = parsedResult[panelKey];
            
            if (expandedAction && typeof expandedAction === 'string' && expandedAction.trim()) {
              resultMap.set(i, expandedAction.trim());
            } else {
              resultMap.set(i, panels[i].action);
            }
          }

          return resultMap;
        } catch (retryError) {
          logger.error("[expandPanelActionsBatch] Retry failed:", retryError as Error);
          // Fall through to template fallback
        }
      }
    }

    // Fallback: use template expansion for all panels
    logger.warn("[expandPanelActionsBatch] AI expansion failed, using template expansion fallback");
    const fallbackMap = new Map<number, string>();
    for (let i = 0; i < panels.length; i++) {
      const panel = panels[i];
      fallbackMap.set(i, expandWithTemplate(panel.action, {
        characters: panel.characters || undefined,
        dialogue: panel.dialogue || undefined,
        setting: panel.setting || undefined,
      }));
    }
    return fallbackMap;
  }
}
