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
import { buildEnhancedPrompt } from "@/lib/story/templates";

import type { SeriesContext, SeriesContextCharacter, SeriesContextLocation } from "./story/types";
export type { SeriesContext, SeriesContextCharacter, SeriesContextLocation };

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
  logger.info(`[parseStory] Split into ${scenes.length} scenes.`);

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
      scriptDetailLevel: options?.scriptDetailLevel
    };

    try {
      const panels = await generatePanelsForScene(scene, panelOptions);

      const normalizedPanels = panels.map(p => {
        if (options?.narrationPreference === 'none' && p.narration) {
          delete p.narration;
        }
        return p;
      });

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
  const { systemPrompt } = buildEnhancedPrompt(prompt, options);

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
  const systemPrompt = `你是一个专业的剧本润色师。请根据用户的指令，优化以下故事文本。
  
  原始故事：
  ${currentText}
  
  优化指令：${instruction}
  
  要求：
  1. 严格遵循用户的优化指令。
  2. 保持原故事的核心情节不变（除非指令要求修改），但**必须**根据指令对文字进行实质性修改润色。
  3. 显著增强语言感染力和画面感，多使用细腻的感官描写。
  4. 这是一个重写任务，请输出重写后的完整故事，不要只给出修改建议或只修改局部。
  5. 直接输出优化后的故事内容，不要输出 Markdown 代码块标记（即不要使用 code block 格式包裹），不要其他解释。`;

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
  }
): Promise<string> {
  const contextStr = context ? `
  相关上下文：
  - 场景环境：${context.setting || "未知"}
  - 登场角色：${context.characters?.join(", ") || "未知"}
  - 角色台词：${context.dialogue || "无"}
  ` : "";

  const systemPrompt = `你是一个专业的电影分镜师。请优化以下分镜描述，使其更具画面感和电影感。

  原描述：
  ${currentAction}
  ${contextStr}

  要求：
  1. 目标字数控制在 200 - 300 字之间。允许更详细的描述。
  2. 如果原描述已经很详细，请重点润色辞藻和微调细节，而不是强行加长。
  3. 增加对光影、色彩、氛围的描写。
  4. 细化角色的微表情、肢体动作和互动细节。
  5. 保持原意不变。
  6. **去重**：如果原描述中包含了对话内容，请在优化时将其剔除，只保留视觉动作描述。Action 中不应包含“说：xxx”这样的文本。
  7. 确保生成内容符合安全规范，避免使用可能触发敏感词过滤的词汇（如过度血腥、暴力、色情或敏感政治隐喻）。如果原意涉及冲突，请侧重于氛围渲染而非直白的感官刺激。
  8. 直接输出优化后的段落，不要其他解释。`;

  const contents = buildContentArray(systemPrompt);

  try {
    const response = await genAI.models.generateContent({
      model: getEffectiveModel("story_improvement", "text"),
      contents,
      config: {
        safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
      }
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

        const retryPrompt = `你是一个专业的电影分镜师。请优化以下分镜描述，使其更具画面感和电影感。
          
            原描述：
            ${sanitizedAction}
            ${contextStr}
          
            要求：
            1. 目标字数控制在 200 - 300 字之间。允许更详细的描述。
            2. 如果原描述已经很详细，请重点润色辞藻和微调细节，而不是强行加长。
            3. 增加对光影、色彩、氛围的描写。
            4. 细化角色的微表情、肢体动作和互动细节。
            5. 保持原意不变。
            6. 确保生成内容符合安全规范，避免使用可能触发敏感词过滤的词汇（如过度血腥、暴力、色情或敏感政治隐喻）。如果原意涉及冲突，请侧重于氛围渲染而非直白的感官刺激。
            7. 直接输出优化后的段落，不要其他解释。`;

        const retryContents = buildContentArray(retryPrompt);

        const retryResponse = await genAI.models.generateContent({
          model: getEffectiveModel("story_improvement", "text"),
          contents: retryContents,
          config: {
            safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
          }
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
  }
): Promise<string> {
  const assessment = assessActionQuality(currentAction);

  if (assessment.needsExpansion) {
    logger.info(`[expandPanelActionIfNeeded] 自动扩展 action (质量评分: ${assessment.score.toFixed(2)}, 原因: ${assessment.reasons.join(', ')})`);
    try {
      return await expandPanelAction(currentAction, context);
    } catch (error) {
      logger.warn("[expandPanelActionIfNeeded] AI 扩展失败，使用模板扩展", error as Error);
      return expandWithTemplate(currentAction, context);
    }
  }

  return currentAction;
}
