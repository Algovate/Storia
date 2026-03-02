import {
  buildContentArray,
} from "./config";
import { unifiedAI as genAI } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { sanitizeContent } from "./contentSanitizer";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "./safetySettings";
import { logger } from "@/lib/infra/logger";
import type { RepresentationType } from "@/lib/style/profiles";
import { splitScenes, type SplitScenesOptions } from "./story/sceneSegmentation";
import { buildSplitScenesOptions } from "./story/sceneSegmentationUtils";
import { safeGenerateContent } from "./safeGenerator";
import { parseJsonFromText } from "./jsonUtils";
import type { AnalyzedScene } from "./story/types";
import { generatePanelsForScene, generatePanelsForAllScenes, type GeneratePanelsOptions } from "./story/panelGeneration";
import { buildEnhancedPrompt } from "@/lib/story/templates.server";
import { getTemplate, buildPrompt } from "./story/templateUtils";
import { analyzeResources } from "./story/resourceAnalysis";

import type { SeriesContext, SeriesContextCharacter, SeriesContextLocation } from "./story/types";
export type { SeriesContext, SeriesContextCharacter, SeriesContextLocation };

const FORM_ALIAS_SPLIT_REGEX = /[\/、,，\s()（）]+/;

function normalizeText(value: string | null | undefined): string {
  return (value || "").toLowerCase().replace(/\s+/g, "");
}

function dedupeStrings(values: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const normalized = (value || "").trim();
    if (!normalized) continue;
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

function collectFormCandidates(
  character: {
    name: string;
    seriesCharacterRef?: string | null;
    seriesCharacterForm?: string | null;
    seriesCharacterForms?: string[] | null;
  },
  seriesContext?: SeriesContext
): string[] {
  const fromCharacter = dedupeStrings([
    ...(character.seriesCharacterForms || []),
    character.seriesCharacterForm,
  ]);

  if (!seriesContext || seriesContext.characters.length === 0) {
    return fromCharacter;
  }

  const targetSeriesName = (character.seriesCharacterRef || "").trim();
  if (!targetSeriesName) {
    return fromCharacter;
  }

  const matched = seriesContext.characters.find((c) => c.name === targetSeriesName);
  if (!matched || !matched.forms || matched.forms.length === 0) {
    return fromCharacter;
  }

  return dedupeStrings([
    ...fromCharacter,
    ...matched.forms.map((f) => f.name),
  ]);
}

function chooseBestFormForPanel(formNames: string[], panelText: string): string | null {
  if (formNames.length === 0) return null;
  if (formNames.length === 1) return formNames[0];

  const text = normalizeText(panelText);
  if (!text) return null;

  let best: { form: string; score: number } | null = null;

  for (const formName of formNames) {
    const aliases = dedupeStrings([
      formName,
      ...formName.split(FORM_ALIAS_SPLIT_REGEX),
      formName.replace(/形态|状态|阶段/g, ""),
    ]).map(normalizeText).filter(Boolean);

    let score = 0;
    for (const alias of aliases) {
      if (alias.length < 2) continue;
      if (text.includes(alias)) {
        score = Math.max(score, alias.length + 5);
      }
    }

    // Phase-aware fallback for common "前期/后期" transitions.
    const earlyHints = ["前期", "初期", "早期", "起初", "最初"];
    const lateHints = ["后期", "末期", "后段", "后来", "黑化", "觉醒", "变身", "最终"];
    const earlyFormHints = ["前", "初", "早", "常态", "普通", "人形", "少女"];
    const lateFormHints = ["后", "末", "终", "黑化", "觉醒", "变身", "战斗", "魔化"];
    const normalizedForm = normalizeText(formName);

    if (earlyHints.some((h) => text.includes(normalizeText(h))) && earlyFormHints.some((h) => normalizedForm.includes(normalizeText(h)))) {
      score = Math.max(score, 4);
    }
    if (lateHints.some((h) => text.includes(normalizeText(h))) && lateFormHints.some((h) => normalizedForm.includes(normalizeText(h)))) {
      score = Math.max(score, 4);
    }

    if (score > 0 && (!best || score > best.score)) {
      best = { form: formName, score };
    }
  }

  return best?.form || null;
}

function applyCharacterFormDecomposition(
  scenes: AnalyzedScene[],
  characters: Array<{
    name: string;
    seriesCharacterRef?: string | null;
    seriesCharacterForm?: string | null;
    seriesCharacterForms?: string[] | null;
  }>,
  seriesContext?: SeriesContext
): AnalyzedScene[] {
  if (!scenes.length || !characters.length) return scenes;

  const characterMap = new Map(characters.map((char) => [char.name, char]));

  return scenes.map((scene) => {
    const panels = scene.panels || [];
    if (panels.length === 0) return scene;

    const updatedPanels = panels.map((panel) => {
      const namesOnScreen = dedupeStrings([
        ...(panel.charactersOnScreen || []),
        panel.dialogueSpeakerName || undefined,
      ]);
      if (namesOnScreen.length === 0) return panel;

      const panelText = [
        scene.name,
        scene.description,
        panel.action,
        panel.dialogue,
      ].filter(Boolean).join(" ");

      const mapping: Record<string, string> = {};

      for (const name of namesOnScreen) {
        const character = characterMap.get(name);
        if (!character) continue;

        const formCandidates = collectFormCandidates(character, seriesContext);
        const matchedForm = chooseBestFormForPanel(formCandidates, panelText);
        if (matchedForm) {
          mapping[name] = matchedForm;
        }
      }

      if (Object.keys(mapping).length === 0) {
        return panel;
      }

      return {
        ...panel,
        characterConstraints: {
          ...(panel.characterConstraints || {}),
          characterForms: {
            ...(panel.characterConstraints?.characterForms || {}),
            ...mapping,
          },
        },
      };
    });

    return {
      ...scene,
      panels: updatedPanels,
    };
  });
}

// Assuming ParsedStoryData and ScriptResult are defined elsewhere or will be defined.
// For the purpose of this edit, I'll add placeholder types if they don't exist in the provided context.
// If they exist in the full document, this would be redundant.
// type ParsedStoryData = any; // Placeholder
// type ScriptResult = any; // Placeholder

export async function parseStory(
  storyText: string,
  options?: {
    narrationPreference?: "auto" | "low" | "none";
    videoMode?: "dialogue" | "narrative";
    targetDuration?: number;
    panelCountRange?: { min: number; max: number };
    representationType?: RepresentationType;
    seriesContext?: SeriesContext;
    storySummary?: string; // Story summary/outline (not a full script) - used as context for panel generation
    editingBuffer?: number;
  }
) {
  logger.info("[parseStory] Starting decoupled story parsing...");

  // Step 1 & 2: Analyze Characters and Items in a single call
  const { characters, items } = await analyzeResources(storyText, {
    seriesContext: options?.seriesContext,
    sanitizationConfig: {
      episode: undefined,
      series: undefined,
    },
    output: {
      includeCharacters: true,
      includeLocations: false,
      includeItems: true,
    },
  });

  logger.info(`[parseStory] Analyzed ${characters.length} characters and ${items.length} items.`);

  // Step 3: Split Scenes (now also generates storySummary)
  // Use storySummary as input context if available, but splitScenes primary input is "storyText".
  // Note: legacy parseStory used storyText input.
  const splitOptions = buildSplitScenesOptions(
    {
      targetDuration: options?.targetDuration,
      representationType: options?.representationType,
    },
    characters
  );

  const splitResult = await splitScenes(storyText, splitOptions);
  const scenes = splitResult.scenes;
  // Use generated storySummary if available, otherwise fallback to provided storySummary or storyText
  const effectiveStorySummary = splitResult.storySummary || options?.storySummary;
  logger.info(`[parseStory] Split into ${scenes.length} scenes. Target Duration: ${options?.targetDuration}`); // Added Log
  if (effectiveStorySummary) {
    logger.info(`[parseStory] Using storySummary from scene splitting (length: ${effectiveStorySummary.length})`);
  }

  // Step 4: Generate Panels for all scenes in a single batch call
  const sceneCount = scenes.length;
  const panelOptions: GeneratePanelsOptions = {
    characters: characters,
    items: items,
    representationType: options?.representationType,
    narrationPreference: options?.narrationPreference,
    videoMode: options?.videoMode,
    targetDuration: options?.targetDuration,
    sceneCount: sceneCount,
    storySummary: effectiveStorySummary,
    storyText: storyText,
    editingBuffer: options?.editingBuffer,
  };

  let scenesWithPanels: AnalyzedScene[];

  try {
    // Try batch generation first
    const panelsMap = await generatePanelsForAllScenes(scenes, panelOptions);

    // Convert map to scenes with panels
    // Convert map to scenes with panels
    scenesWithPanels = scenes.map((scene, index) => {
      const result = panelsMap.get(index);
      const panels = result?.panels || [];
      const narrationSegments = result?.narrationSegments;

      const normalizedPanels = panels.map(p => {
        return p;
      });

      // Log panel count summary for each scene
      logger.info(`[parseStory] 场景 ${index + 1}/${sceneCount} "${scene.name}"：已生成 ${normalizedPanels.length} 个分镜`);

      return {
        ...scene,
        panels: normalizedPanels,
        narrationSegments
      };
    });
  } catch (batchError) {
    logger.warn("[parseStory] Batch panel generation failed, falling back to individual generation:", batchError as Error);

    // Fallback to individual generation
    const { runConcurrentMapped } = await import("@/lib/infra/utils");
    scenesWithPanels = await runConcurrentMapped(scenes, 3, async (scene, index) => {
      logger.info(`[parseStory] Generating panels for scene ${index + 1}/${sceneCount}: ${scene.name}`);

      const individualOptions: GeneratePanelsOptions = {
        ...panelOptions,
        sceneIndex: index,
        totalScenes: sceneCount,
      };

      try {
        const panels = await generatePanelsForScene(scene, individualOptions);

        const normalizedPanels = panels.map(p => {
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
  }

  const scenesWithFormDecomposition = applyCharacterFormDecomposition(
    scenesWithPanels,
    characters,
    options?.seriesContext
  );

  return {
    characters,
    items,
    scenes: scenesWithFormDecomposition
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
    model: getEffectiveModel("story_generation"),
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
    model: getEffectiveModel("story_improvement"),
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
  const contextStr = context
    ? `
  - 场景环境：${context.setting || "未知"}
  - 登场角色：${context.characters?.join(", ") || "未知"}
  - 角色台词：${context.dialogue || "无"}`
    : "";

  const panelsList = `分镜 1：
  原描述：${currentAction}
  相关上下文：${contextStr || "无"}`;

  const template = await getTemplate('expandPanelActionsBatch');
  const systemPrompt = buildPrompt(template, { panelsList });


  const contents = buildContentArray(systemPrompt);

  try {
    // Build business description for feedback
    let businessDescription = "正在扩展动作描述";
    if (context?.progressInfo) {
      businessDescription = `正在扩展动作描述 ${context.progressInfo.current}/${context.progressInfo.total}`;
    }

    const response = await genAI.models.generateContent({
      model: getEffectiveModel("story_improvement"),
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

    try {
      const parsed = parseJsonFromText(text) as Record<string, string>;
      const expanded = parsed.panel_1;
      if (expanded && expanded.trim()) return expanded.trim();
      logger.warn("[expandPanelAction] Missing panel_1 in JSON response, using original action");
      return currentAction;
    } catch (parseError) {
      logger.error("[expandPanelAction] Failed to parse JSON response", parseError as Error);
      return currentAction;
    }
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
        const retryContextStr = context
          ? `
  - 场景环境：${context.setting || "未知"}
  - 登场角色：${context.characters?.join(", ") || "未知"}
  - 角色台词：${context.dialogue || "无"}`
          : "";
        const retryPanelsList = `分镜 1：
  原描述：${sanitizedAction}
  相关上下文：${retryContextStr || "无"}`;

        const retryPrompt = buildPrompt(template, { panelsList: retryPanelsList });

        const retryContents = buildContentArray(retryPrompt);

        // Build business description for retry
        let retryBusinessDescription = "正在扩展动作描述（重试）";
        if (context?.progressInfo) {
          retryBusinessDescription = `正在扩展动作描述 ${context.progressInfo.current}/${context.progressInfo.total}（重试）`;
        }

        const retryResponse = await genAI.models.generateContent({
          model: getEffectiveModel("story_improvement"),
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
        try {
          const parsedRetry = parseJsonFromText(retryText) as Record<string, string>;
          const expandedRetry = parsedRetry.panel_1;
          if (expandedRetry && expandedRetry.trim()) return expandedRetry.trim();
          return currentAction;
        } catch (parseError) {
          logger.error("[expandPanelAction] Failed to parse retry JSON response", parseError as Error);
          return currentAction;
        }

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
      model: getEffectiveModel("story_improvement"),
      contents,
      config: {
        safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
        maxOutputTokens: 65536,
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
            model: getEffectiveModel("story_improvement"),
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

// -----------------------------------------------------------------------------
// Start-frame description expansion (for 首帧图生成)
// -----------------------------------------------------------------------------

export interface StartFrameQualityAssessment {
  score: number;
  needsExpansion: boolean;
  reasons: string[];
}

/**
 * Assess start-frame (首帧) description quality. Used to decide whether to expand
 * for use as first-frame image generation prompt.
 */
export function assessStartFrameQuality(description: string): StartFrameQualityAssessment {
  let score = 1.0;
  const reasons: string[] = [];

  if (!description || description.trim().length === 0) {
    return {
      score: 0,
      needsExpansion: true,
      reasons: ["首帧描述为空"],
    };
  }

  const len = description.trim().length;

  if (len < 50) {
    score -= 0.3;
    reasons.push("描述过短（少于50字符）");
  } else if (len < 100) {
    score -= 0.1;
    reasons.push("描述较短（少于100字符）");
  }

  const visualKeywords = [
    "光影",
    "色彩",
    "构图",
    "姿态",
    "表情",
    "环境",
    "氛围",
    "光线",
    "阴影",
    "色调",
    "角色",
    "画面",
  ];
  const hasVisual = visualKeywords.some((k) => description.includes(k));
  if (!hasVisual) {
    score -= 0.2;
    reasons.push("缺少视觉/氛围关键词");
  }

  const atmosphereKeywords = ["氛围", "气氛", "环境", "光线", "阴影", "色调"];
  const hasAtmosphere = atmosphereKeywords.some((k) => description.includes(k));
  if (!hasAtmosphere && len < 150) {
    score -= 0.1;
    reasons.push("缺少氛围描述");
  }

  score = Math.max(0, Math.min(1, score));

  return {
    score,
    needsExpansion: score < 0.7,
    reasons: reasons.length > 0 ? reasons : [],
  };
}

/**
 * Expand a single start-frame description for use as first-frame image prompt.
 * On failure, returns the original description (no throw).
 */
export async function expandStartFrameDescription(
  currentDescription: string,
  context?: {
    characters?: string[] | null;
    dialogue?: string | null;
    setting?: string | null;
    sanitizationConfig?: {
      episode?: import("@/types/episode").EpisodeSanitizationConfig | null;
      series?: import("@/types/episode").SeriesSanitizationConfig | null;
    };
    progressInfo?: { current: number; total: number };
  }
): Promise<string> {
  const contextStr = context
    ? `
  - 场景环境：${context.setting || "未知"}
  - 登场角色：${context.characters?.join(", ") || "未知"}
  - 角色台词：${context.dialogue || "无"}`
    : "";

  const panelsList = `分镜 1：
  原首帧描述：${currentDescription}
  相关上下文：${contextStr || "无"}`;

  const template = await getTemplate("expandStartFrameDescriptionsBatch");
  const systemPrompt = buildPrompt(template, { panelsList });
  const contents = buildContentArray(systemPrompt);

  try {
    let businessDescription = "正在扩展首帧描述";
    if (context?.progressInfo) {
      businessDescription = `正在扩展首帧描述 ${context.progressInfo.current}/${context.progressInfo.total}`;
    }

    const response = await genAI.models.generateContent(
      {
        model: getEffectiveModel("story_improvement"),
        contents,
        config: { safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS },
      },
      { caller: "[expandStartFrame]", businessDescription }
    );

    if (response.promptFeedback?.blockReason) {
      logger.warn(
        `[expandStartFrameDescription] Content blocked: ${response.promptFeedback.blockReason}`
      );
      return currentDescription;
    }

    const text = (response.text || "").trim();
    if (!text) return currentDescription;
    try {
      const parsed = parseJsonFromText(text) as Record<string, string>;
      const expanded = parsed.panel_1;
      if (expanded && expanded.trim()) return expanded.trim();
      return currentDescription;
    } catch (parseError) {
      logger.warn("[expandStartFrameDescription] Failed to parse JSON", parseError as Error);
      return currentDescription;
    }
  } catch (error) {
    logger.warn("[expandStartFrameDescription] AI expansion failed, keeping original", error as Error);
    return currentDescription;
  }
}

/**
 * Batch expand start-frame descriptions. Returns Map<index, expandedDescription>.
 * On full batch failure, falls back to per-panel expand (which keeps original on failure).
 */
export async function expandStartFrameDescriptionsBatch(
  panels: Array<{
    description: string;
    characters?: string[] | null;
    dialogue?: string | null;
    setting?: string | null;
  }>,
  options?: {
    sanitizationConfig?: {
      episode?: import("@/types/episode").EpisodeSanitizationConfig | null;
      series?: import("@/types/episode").SeriesSanitizationConfig | null;
    };
    batchSize?: number;
  }
): Promise<Map<number, string>> {
  if (panels.length === 0) return new Map();

  // Use smaller chunks to avoid context window limits and improve parallelism
  // Default to 10 if not specified (previous behavior was "all in one", which caused timeouts)
  const BATCH_SIZE = options?.batchSize || 10;

  // Helper to process a single chunk
  const processChunk = async (
    chunkPanels: typeof panels,
    startIndex: number
  ): Promise<Map<number, string>> => {
    const panelsList = chunkPanels
      .map((p, i) => {
        const n = startIndex + i + 1;
        const ctx = `
    - 场景环境：${p.setting || "未知"}
    - 登场角色：${p.characters?.join(", ") || "未知"}
    - 角色台词：${p.dialogue || "无"}`;
        return `分镜 ${n}：\n  原首帧描述：${p.description}\n  相关上下文：${ctx}`;
      })
      .join("\n\n");

    const template = await getTemplate("expandStartFrameDescriptionsBatch");
    const systemPrompt = buildPrompt(template, { panelsList });
    const contents = buildContentArray(systemPrompt);

    try {
      const response = await genAI.models.generateContent(
        {
          model: getEffectiveModel("story_improvement"),
          contents,
          config: {
            safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
            maxOutputTokens: 20480,
          },
        },
        {
          caller: "[expandStartFramesBatch]",
          businessDescription: `正在批量扩展首帧描述 (分镜 ${startIndex + 1}-${startIndex + chunkPanels.length})`,
        }
      );

      if (response.promptFeedback?.blockReason) {
        throw new Error(`Content blocked: ${response.promptFeedback.blockReason}`);
      }

      const text = (response.text || "").trim();
      if (!text) throw new Error("Empty response");

      let parsed: Record<string, string>;
      try {
        const m = text.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/) || text.match(/(\{[\s\S]*\})/);
        const raw = m ? m[1] : text;
        parsed = JSON.parse(raw);
      } catch (e) {
        // Log partial error but throw to trigger fallback
        logger.warn(`[expandStartFramesBatch] JSON parse failed for chunk ${startIndex}`, e);
        throw new Error("Failed to parse JSON");
      }

      const chunkResult = new Map<number, string>();
      for (let i = 0; i < chunkPanels.length; i++) {
        // The prompt asks for "panel_N" keys. 
        // If we split into chunks, the prompt will see "分镜 X, Y, Z". 
        // We need to match the keys returned by AI.
        // Assuming AI follows the numbers in the prompt (startIndex + i + 1).
        const globalIndex = startIndex + i;
        const panelNum = globalIndex + 1;
        const key = `panel_${panelNum}`;
        const val = parsed[key];

        if (typeof val === "string" && val.trim()) {
          chunkResult.set(globalIndex, val.trim());
        } else {
          // Try alternative keys if AI reset numbering? 
          // If AI outputted panel_1, panel_2 for a chunk starting at 11...
          // We might need to check that.
          // But our prompt constructing uses `const n = startIndex + i + 1;` so it requests specific numbers.
          // Fallback to original
          chunkResult.set(globalIndex, chunkPanels[i].description);
        }
      }
      return chunkResult;

    } catch (err) {
      logger.warn(
        `[expandStartFramesBatch] Chunk ${startIndex} failed, falling back to per-panel expansion`,
        err as Error
      );
      // Fallback: per-panel expansion for this chunk
      const fallback = new Map<number, string>();
      // Run fallback in parallel for this chunk
      await Promise.all(chunkPanels.map(async (p, i) => {
        const globalIndex = startIndex + i;
        const expanded = await expandStartFrameDescription(p.description, {
          characters: p.characters,
          dialogue: p.dialogue,
          setting: p.setting,
          progressInfo: { current: globalIndex + 1, total: panels.length },
          sanitizationConfig: options?.sanitizationConfig,
        });
        fallback.set(globalIndex, expanded);
      }));
      return fallback;
    }
  };

  // Split panels into chunks
  const chunks = [];
  for (let i = 0; i < panels.length; i += BATCH_SIZE) {
    chunks.push({
      start: i,
      data: panels.slice(i, i + BATCH_SIZE)
    });
  }

  // Process chunks in parallel
  const chunkResults = await Promise.all(
    chunks.map(chunk => processChunk(chunk.data, chunk.start))
  );

  // Merge results
  const finalResult = new Map<number, string>();
  for (const map of chunkResults) {
    for (const [k, v] of map) {
      finalResult.set(k, v);
    }
  }

  return finalResult;
}
