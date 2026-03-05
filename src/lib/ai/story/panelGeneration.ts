import { buildContentArray } from "../config";
import { unifiedAI as genAI } from "../unifiedClient";
import { getEffectiveModel, getAnalysisConfig } from "@/lib/config/server";
import { getModelsConfig } from "@/lib/config/loader";
import { getTemplate, buildPrompt } from "./templateUtils";
import { logger } from "@/lib/infra/logger";
import { parseJsonFromText } from "../jsonUtils";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "../safetySettings";
import { sanitizeContent } from "../contentSanitizer";
import type { AnalyzedCharacter, AnalyzedItem, AnalyzedScene, AnalyzedPanel } from "./types";
import { getRepresentationTypeLabel, type RepresentationType } from "@/lib/style/profiles";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";

export interface GeneratePanelsOptions {
    characters: AnalyzedCharacter[]; // REQUIRED: Strong dependency
    items?: AnalyzedItem[]; // Optional: Items available in the story
    stylePreset?: string;    // Visual style (informational for prompt tone)
    representationType?: RepresentationType;
    narrationPreference?: "auto" | "low" | "none";
    videoMode?: "dialogue" | "narrative"; // "剧情模式" | "解说模式"
    targetDuration?: number; // Total episode target duration, used to estimate panel count per scene
    sceneCount?: number; // Total scenes in episode, to allocate panel budget
    editingBuffer?: number; // Multiplier for generating extra material (e.g., 2.0 = 2x footage)
    storySummary?: string; // Story summary/outline (not a full script) - used as context reference
    storyText?: string; // Original story text
    sceneIndex?: number; // Current scene index (0-based) for progress display
    totalScenes?: number; // Total number of scenes for progress display
    sanitizationConfig?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    };
}

function buildNarrationInstruction(preference: "auto" | "low" | "none", videoMode?: "dialogue" | "narrative"): string {
    // Priority: Video Mode > Preference
    if (videoMode === "narrative") {
        return "【解说模式】：(Narrative Video Mode)\n   - **旁白 (Narration)**：必须生成丰富、连贯的旁白（`narrationSegments`），这是解说视频的核心。旁白应像纪录片解说或有声书一样，持续讲解剧情、背景或心理活动。\n   - **画面 (Visuals)**：画面是为旁白服务的。请根据旁白的内容设计分镜，展示旁白提到的物体、场景或动作。";
    }
    if (videoMode === "dialogue") {
        return "【剧情模式】：(Dialogue/Drama Video Mode)\n   - **旁白 (Narration)**：严禁生成长篇大论的旁白。仅在必要时（如场景切换、时间流逝）生成极简的说明性旁白。主要剧情必须通过角色 Dialogue 表达。\n   - **视觉 (Visuals)**：**严禁使用漫画气泡 (Speech Bubbles)**。这是一部依靠配音和字幕的影视化短视频。画面应聚焦于说话人的动态（口型、表情）或听话人的反应。";
    }

    // Fallback to legacy preference logic
    if (preference === "none") {
        return "旁白控制：请勿生成任何 `narrationSegments`，完全依靠角色 dialogue 推进剧情。";
    }
    if (preference === "low") {
        return "旁白控制：尽量减少 `narrationSegments` 的数量，仅在转场或必要说明时使用，优先使用 dialogue。";
    }
    return "旁白控制：根据剧情需要生成 `narrationSegments`，通过解说词连接画面，不用局限于分镜边界。";
}

/**
 * Build character context string for prompt templates
 */
function buildCharacterContext(characters: AnalyzedCharacter[]): string {
    if (characters.length === 0) {
        return "";
    }
    const charList = characters.map(c => {
        const forms = [
            ...(c.seriesCharacterForms || []),
            ...(c.seriesCharacterForm ? [c.seriesCharacterForm] : []),
        ].filter(Boolean);
        const formsNote = forms.length > 0
            ? `；可用形态: ${Array.from(new Set(forms)).join("、")}`
            : "";
        return `- **${c.name}**: ${c.description} (外貌: ${c.appearance}${formsNote})`;
    }).join('\n');
    return `
    **【可用角色列表】**：
    ${charList}
    
    **重要约束**：
    1. \`charactersOnScreen\` 字段必须严格使用上述列表中的名字。
    2. 如果画面中出现了列表外的"路人"，请不要将其列入 \`charactersOnScreen\`，除非他们有重要戏份。
    3. Action 描述中涉及角色动作时，请确保符合其性格特征。`;
}

/**
 * Build item context string for prompt templates
 */
function buildItemContext(items: AnalyzedItem[]): string {
    if (items.length === 0) {
        return "";
    }
    const itemList = items.map(i =>
        `- **${i.name}**: ${i.description} (类型: ${i.type}, 外观: ${i.appearance})`
    ).join('\n');
    return `
    **【可用物品列表】**：
    ${itemList}
    
    **重要约束**：
    1. \`itemsOnScreen\` 字段必须严格使用上述列表中的名字。
    2. 如果画面中出现了列表外的"背景物品"，请不要将其列入 \`itemsOnScreen\`，除非它们有重要戏份。
    3. Action 描述中涉及物品时，请确保符合其外观描述。`;
}

/**
 * Build script context string for prompt templates
 */
function buildScriptContext(storySummary?: string, storyText?: string): string {
    const referenceText = storySummary || storyText;
    if (!referenceText) {
        return "";
    }
    return `
    **【参考故事概要】**：
    ${referenceText.slice(0, 1000)}...`;
}

/**
 * Calculate scene duration budgets based on target duration and editing buffer
 */
function calculateSceneDurations(
    baseTargetDuration: number,
    totalScenes: number,
    editingBuffer: number
): { sceneBaseDuration: number; sceneEffectiveDuration: number } {
    const sceneBaseDuration = Math.round(baseTargetDuration / totalScenes);
    const sceneEffectiveDuration = Math.round(sceneBaseDuration * editingBuffer);
    return { sceneBaseDuration, sceneEffectiveDuration };
}

/**
 * Build quantity instruction string based on scene effective duration
 * @param sceneEffectiveDuration - Effective duration for the scene (with editing buffer)
 * @param isSingleScene - Whether this is for a single scene (affects wording)
 * @returns Quantity instruction string and shot range
 */
function buildQuantityInstruction(
    sceneEffectiveDuration: number,
    maxPanelDuration: number,
    isSingleScene: boolean = false
): { instruction: string; minShots: number; maxShots: number } {
    const defaultInstruction = isSingleScene
        ? "本场景参考分镜数：1 - 6 个（软性建议，请根据叙事节奏自由分配）。"
        : "每个场景参考分镜数：1 - 6 个（软性建议，请根据叙事节奏自由分配）。";

    let minShots = 1;
    let maxShots = 6;

    if (sceneEffectiveDuration > 0) {
        const targetShots = Math.max(1, Math.round(sceneEffectiveDuration / maxPanelDuration));
        minShots = Math.max(1, targetShots - 1);
        maxShots = Math.max(minShots + 2, targetShots + 2); // Ensure some range

        const instruction = isSingleScene
            ? `本场景参考分镜数：${minShots} - ${maxShots} 个（基于时长参考 ${sceneEffectiveDuration}s）。这是一个软性建议，如果需要更多分镜来保证质量，请随意调整。`
            : `每个场景参考分镜数：${minShots} - ${maxShots} 个（基于时长参考 ${sceneEffectiveDuration}s）。这是一个软性建议，如果需要更多分镜来保证质量，请随意调整。`;

        return { instruction, minShots, maxShots };
    }

    return { instruction: defaultInstruction, minShots, maxShots };
}

/**
 * Validate and clamp panel durations to configured maximum
 */
function normalizeDialogueConsistency(
    panel: AnalyzedPanel,
    logPrefix: string
): { dialogueSpeakerName?: string | null; charactersOnScreen?: string[] } {
    const hasDialogue = !!panel.dialogue && panel.dialogue.trim().length > 0;
    const speaker = panel.dialogueSpeakerName?.trim();

    if (hasDialogue && !speaker) {
        throw new Error(`${logPrefix} Missing dialogueSpeakerName for dialogue panel: ${panel.action.slice(0, 40)}...`);
    }
    if (!hasDialogue && speaker) {
        throw new Error(`${logPrefix} dialogueSpeakerName must be null/empty when dialogue is empty.`);
    }

    let normalizedCharactersOnScreen = Array.isArray(panel.charactersOnScreen)
        ? [...panel.charactersOnScreen]
        : [];

    if (hasDialogue && speaker) {
        if (normalizedCharactersOnScreen.length === 0) {
            logger.warn(
                `${logPrefix} Auto-fixing empty charactersOnScreen by injecting dialogueSpeakerName "${speaker}".`,
                { action: panel.action.slice(0, 80) }
            );
            normalizedCharactersOnScreen = [speaker];
        }

        if (!normalizedCharactersOnScreen.includes(speaker)) {
            logger.warn(
                `${logPrefix} Auto-fixing charactersOnScreen by appending dialogueSpeakerName "${speaker}".`,
                {
                    action: panel.action.slice(0, 80),
                    originalCharactersOnScreen: normalizedCharactersOnScreen,
                }
            );
            normalizedCharactersOnScreen = [...normalizedCharactersOnScreen, speaker];
        }
    }

    return {
        dialogueSpeakerName: speaker || null,
        charactersOnScreen: normalizedCharactersOnScreen.length > 0 ? normalizedCharactersOnScreen : undefined,
    };
}

function validatePanelDurations(panels: AnalyzedPanel[], maxPanelDuration: number, logPrefix: string = "[validatePanelDurations]"): AnalyzedPanel[] {
    return panels.map((panel) => {
        const normalizedDialogue = normalizeDialogueConsistency(panel, logPrefix);
        const originalDuration = panel.estimatedDuration || maxPanelDuration;
        let finalDuration = originalDuration;

        if (finalDuration > maxPanelDuration) {
            logger.warn(`${logPrefix} Clamping panel duration from ${finalDuration}s to ${maxPanelDuration}s. Action: ${panel.action.slice(0, 20)}...`);
            finalDuration = maxPanelDuration;
        }

        return {
            ...panel,
            ...normalizedDialogue,
            estimatedDuration: finalDuration,
        };
    });
}

/**
 * Adds a unique ID to each panel.
 */
function addPanelIds(panels: AnalyzedPanel[]): AnalyzedPanel[] {
    return panels.map((panel, index) => ({
        ...panel,
        id: panel.id || `panel-${Date.now()}-${index}`, // Generate a simple unique ID if not present
    }));
}


export async function generatePanelsForScene(
    scene: AnalyzedScene,
    options: GeneratePanelsOptions
): Promise<AnalyzedPanel[]> {
    const characters = options.characters || [];
    const representationLabel = options.representationType
        ? getRepresentationTypeLabel(options.representationType)
        : "通用";
    const narrationInstruction = buildNarrationInstruction(options.narrationPreference || "auto", options.videoMode);

    // Editing buffer support: calculate effective duration for AI
    const editingBuffer = options.editingBuffer || 1.0;
    const baseTargetDuration = options.targetDuration || 0;
    const totalScenes = options.sceneCount && options.sceneCount > 0 ? options.sceneCount : 1;

    // Calculate scene duration budgets
    const { sceneBaseDuration, sceneEffectiveDuration } = calculateSceneDurations(
        baseTargetDuration,
        totalScenes,
        editingBuffer
    );

    // Get configured max panel duration
    const analysisConfig = getAnalysisConfig();
    const maxPanelDuration = analysisConfig.ai_analysis.max_panel_duration || 15;

    // Build quantity instruction
    const { instruction: quantityInstruction, minShots, maxShots } = buildQuantityInstruction(
        sceneEffectiveDuration,
        maxPanelDuration,
        true // isSingleScene
    );

    if (sceneEffectiveDuration > 0) {
        logger.debug(`[generatePanelsForScene] Scene Pacing Guide: ${sceneEffectiveDuration}s (Soft Limit) for scene "${scene.name}". Max Panel Duration: ${maxPanelDuration}s. Suggesting ${minShots}-${maxShots} shots.`);
    } else {
        logger.debug(`[generatePanelsForScene] No duration guidance. Effective: ${sceneEffectiveDuration}, Target: ${baseTargetDuration}`);
    }

    // Build context strings using helper functions
    const characterContext = buildCharacterContext(characters);
    const itemContext = buildItemContext(options.items || []);
    const scriptContext = buildScriptContext(options.storySummary, options.storyText);

    // Calculate per-panel target duration
    // Panel duration aligned with model max capability or configured param
    const targetPanelDuration = maxPanelDuration;

    const scenesList = `场景 1：
  - 名称：${scene.name || "场景 1"}
  - 描述：${scene.description}
  - 氛围：${scene.mood || "未知"}
  - 地点：${scene.setting || "未知"}
  - 作用：${scene.sceneReason || "未知"}`;

    const template = await getTemplate('generatePanelsForAllScenes');
    const panelRules = await getTemplate('panelRules');
    const prompt = buildPrompt(template, {
        scenesList: scenesList,
        representationLabel: representationLabel,
        characterContext: characterContext,
        itemContext: itemContext,
        scriptContext: scriptContext,
        narrationInstruction: narrationInstruction,
        quantityInstruction: quantityInstruction,
        targetDuration: sceneBaseDuration.toString(),
        effectiveDuration: sceneEffectiveDuration.toString(),
        editingBuffer: editingBuffer.toString(),
        sceneCount: totalScenes.toString(),
        sceneEffectiveDuration: sceneEffectiveDuration.toString(),
        targetPanelDuration: targetPanelDuration.toString(),
        maxPanelDuration: maxPanelDuration.toString(), // Pass maxPanelDuration
        panelRules: panelRules
    });

    const contents = buildContentArray(prompt);

    try {
        // Build business description for feedback
        let businessDescription = "正在生成分镜";
        if (options.sceneIndex !== undefined && options.totalScenes !== undefined) {
            businessDescription = `正在为场景 ${options.sceneIndex + 1}/${options.totalScenes} 生成分镜`;
        }

        const response = await genAI.models.generateContent({
            model: getEffectiveModel("story_parse"),
            contents,
            config: {
                responseMimeType: "application/json",
                safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
            },
        }, {
            caller: "[generatePanels]",
            businessDescription,
        });

        const text = response.text || "";
        if (!text.trim()) {
            throw new Error("Empty response from AI");
        }

        const parsed = parseJsonFromText(text) as unknown;
        const root = resolvePanelsRoot(parsed);
        const extracted = extractDataFromSceneData(root, "scene_1");
        if (extracted && extracted.panels) {
            const validatedPanels = validatePanelDurations(extracted.panels, maxPanelDuration, "[generatePanelsForScene] scene_1");
            return addPanelIds(validatedPanels);
        }

        if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
            const parsedData = parsed as { panels?: AnalyzedPanel[] };
            if (parsedData.panels && Array.isArray(parsedData.panels)) {
                const validatedPanels = validatePanelDurations(parsedData.panels, maxPanelDuration, `[generatePanelsForScene][${scene.name}]`);
                return addPanelIds(validatedPanels);
            }
        }

        throw new Error("[generatePanelsForScene] AI did not return a valid panels payload.");

    } catch (error) {
        const err = error as Error;
        if (err.message?.includes("PROHIBITED_CONTENT") || err.message?.includes("Empty response")) {
            // Simple retry logic similar to others
            // Check if sanitization is enabled
            const { getEffectiveSanitizationConfig } = await import("../contentSanitizer");
            const effectiveSanitizeConfig = getEffectiveSanitizationConfig(
                options.sanitizationConfig?.episode,
                options.sanitizationConfig?.series
            );
            const { enabled: sanitizeEnabled } = effectiveSanitizeConfig;

            if (!sanitizeEnabled) {
                logger.warn("[generatePanelsForScene] Content blocked but sanitization is disabled, cannot retry");
                throw error;
            }

            logger.warn("[generatePanelsForScene] Content blocked. Retrying with sanitized inputs...");
            try {
                // We sanitize the scene description as it's the main dynamic input
                const sanitizedDesc = await sanitizeContent(
                    scene.description,
                    options.sanitizationConfig?.episode,
                    options.sanitizationConfig?.series
                );
                // Rebuild prompt with sanitized description
                const sanitizedScenesList = `场景 1：
  - 名称：${scene.name || "场景 1"}
  - 描述：${sanitizedDesc}
  - 氛围：${scene.mood || "未知"}
  - 地点：${scene.setting || "未知"}
  - 作用：${scene.sceneReason || "未知"}`;
                const sanitizedPanelRules = panelRules;
                const sanitizedPrompt = buildPrompt(template, {
                    scenesList: sanitizedScenesList,
                    representationLabel: representationLabel,
                    characterContext: characterContext,
                    itemContext: itemContext,
                    scriptContext: scriptContext,
                    narrationInstruction: narrationInstruction,
                    quantityInstruction: quantityInstruction,
                    targetDuration: sceneBaseDuration.toString(),
                    effectiveDuration: sceneEffectiveDuration.toString(),
                    editingBuffer: editingBuffer.toString(),
                    sceneCount: totalScenes.toString(),
                    sceneEffectiveDuration: sceneEffectiveDuration.toString(),
                    targetPanelDuration: targetPanelDuration.toString(),
                    maxPanelDuration: maxPanelDuration.toString(), // Pass maxPanelDuration
                    panelRules: sanitizedPanelRules
                });
                const retryContents = buildContentArray(sanitizedPrompt);
                const retryResponse = await genAI.models.generateContent({
                    model: getEffectiveModel("story_parse"),
                    contents: retryContents,
                    config: { responseMimeType: "application/json", safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS },
                });
                const retryText = retryResponse.text || "";
                if (!retryText.trim()) throw new Error("Empty response after sanitization");
                const parsedRetry = parseJsonFromText(retryText) as unknown;
                const retryRoot = resolvePanelsRoot(parsedRetry);
                const retryExtracted = extractDataFromSceneData(retryRoot, "scene_1");
                if (retryExtracted && retryExtracted.panels) {
                    const validatedPanels = validatePanelDurations(retryExtracted.panels, maxPanelDuration, "[generatePanelsForScene] retry scene_1");
                    return addPanelIds(validatedPanels);
                }
                if (typeof parsedRetry === "object" && parsedRetry !== null && !Array.isArray(parsedRetry)) {
                    const legacyPanels = (parsedRetry as { panels?: AnalyzedPanel[] }).panels;
                    if (Array.isArray(legacyPanels)) {
                        const validatedPanels = validatePanelDurations(legacyPanels, maxPanelDuration, "[generatePanelsForScene] retry panels");
                        return addPanelIds(validatedPanels);
                    }
                }
                return [];
            } catch (retryErr) {
                logger.error("[generatePanelsForScene] Retry failed:", retryErr as Error);
                throw error;
            }
        }
        throw error;
    }
}

/**
 * Extract panels for a scene from parsed AI output.
 * Handles: (1) { panels: [...] }, (2) scene value as array directly, (3) nested data/scenes.
 * Returns panels array or null if missing/invalid.
 */
// Re-export AnalyzedScene to use its types

/**
 * Result of analyzing a scene's panels and narration
 */
export interface SceneAnalysisResult {
    panels: AnalyzedPanel[];
    narrationSegments?: AnalyzedScene['narrationSegments'];
}

/**
 * Extract panels and narration for a scene from parsed AI output.
 * Handles: (1) { panels: [...], narrationSegments: [...] }, (2) { panels: [...] }, (3) Array (panels only)
 */
function extractDataFromSceneData(
    root: Record<string, unknown>,
    sceneKey: string
): SceneAnalysisResult | null {
    const sceneData = root[sceneKey];

    // Case 1 & 2: Object with 'panels' (and optional 'narrationSegments')
    if (sceneData && typeof sceneData === "object" && !Array.isArray(sceneData)) {
        const obj = sceneData as Record<string, unknown>;
        if (Array.isArray(obj.panels)) {
            const result: SceneAnalysisResult = {
                panels: obj.panels as AnalyzedPanel[]
            };

            // Extract narration segments if present
            if (Array.isArray(obj.narrationSegments)) {
                result.narrationSegments = obj.narrationSegments as AnalyzedScene['narrationSegments'];
            }

            return result;
        }
    }

    // Case 3: Array of panels (legacy/fallback)
    if (Array.isArray(sceneData)) {
        return {
            panels: sceneData as AnalyzedPanel[]
        };
    }

    return null;
}

/**
 * Resolve root object from parsed AI response. Handles nested { data: {...} } or { scenes: {...} }.
 */
function resolvePanelsRoot(parsed: unknown): Record<string, unknown> {
    if (typeof parsed !== "object" || parsed === null) {
        // Should not happen if caller checks, but for safety
        return {};
    }

    // Handle array response (common with some models) - merge into single object
    if (Array.isArray(parsed)) {
        logger.warn(`[resolvePanelsRoot] AI returned array (len=${parsed.length}) instead of object. Merging...`);
        const root: Record<string, unknown> = {};
        for (const item of parsed) {
            if (typeof item === 'object' && item !== null) {
                Object.assign(root, item);
            }
        }
        return root;
    }

    const obj = parsed as Record<string, unknown>;
    const data = obj.data;
    if (typeof data === "object" && data !== null && !Array.isArray(data)) {
        return data as Record<string, unknown>;
    }
    const scenes = obj.scenes;
    if (typeof scenes === "object" && scenes !== null && !Array.isArray(scenes)) {
        return scenes as Record<string, unknown>;
    }
    return obj;
}

/**
 * Safe summary for logging (avoids huge payloads).
 */
function safeSummary(value: unknown, maxLen: number = 400): string {
    try {
        const s = JSON.stringify(value);
        return s.length <= maxLen ? s : `${s.substring(0, maxLen)}...`;
    } catch {
        return String(value);
    }
}

/**
 * Generate panels for all scenes in a single AI call
 * Returns a map of scene index to panels array
 */
export async function generatePanelsForAllScenes(
    scenes: AnalyzedScene[],
    options: GeneratePanelsOptions
): Promise<Map<number, SceneAnalysisResult>> {
    if (scenes.length === 0) {
        return new Map();
    }

    const characters = options.characters || [];
    const representationLabel = options.representationType
        ? getRepresentationTypeLabel(options.representationType)
        : "通用";
    const narrationInstruction = buildNarrationInstruction(options.narrationPreference || "auto", options.videoMode);

    // Editing buffer support: calculate effective duration for AI
    const editingBuffer = options.editingBuffer || 1.0;
    const baseTargetDuration = options.targetDuration || 0;
    const totalScenes = scenes.length;

    // Get configured max panel duration
    const analysisConfig = getAnalysisConfig();
    const maxPanelDuration = analysisConfig.ai_analysis.max_panel_duration || 15;

    // Calculate scene duration budgets
    const { sceneEffectiveDuration } = calculateSceneDurations(
        baseTargetDuration,
        totalScenes,
        editingBuffer
    );
    const { instruction: quantityInstruction } = buildQuantityInstruction(
        sceneEffectiveDuration,
        maxPanelDuration, // Pass maxPanelDuration
        false // isSingleScene
    );

    // Build context strings using helper functions
    const characterContext = buildCharacterContext(characters);
    const itemContext = buildItemContext(options.items || []);
    const scriptContext = buildScriptContext(options.storySummary, options.storyText);
    const targetPanelDuration = maxPanelDuration; // Aligned with configured max

    // Build scenes list
    const scenesList = scenes.map((scene, index) => {
        const sceneNum = index + 1;
        return `场景 ${sceneNum}：
  - 名称：${scene.name || `场景 ${sceneNum}`}
  - 描述：${scene.description}
  - 氛围：${scene.mood || "未知"}
  - 地点：${scene.setting || "未知"}
  - 作用：${scene.sceneReason || "未知"}`;
    }).join('\n\n');

    const template = await getTemplate('generatePanelsForAllScenes');
    const panelRules = await getTemplate('panelRules');
    const prompt = buildPrompt(template, {
        scenesList: scenesList,
        representationLabel: representationLabel,
        characterContext: characterContext,
        itemContext: itemContext,
        scriptContext: scriptContext,
        narrationInstruction: narrationInstruction,
        quantityInstruction: quantityInstruction,
        targetDuration: baseTargetDuration.toString(),
        effectiveDuration: (baseTargetDuration * editingBuffer).toString(),
        editingBuffer: editingBuffer.toString(),
        sceneCount: totalScenes.toString(),
        sceneEffectiveDuration: sceneEffectiveDuration.toString(),
        targetPanelDuration: targetPanelDuration.toString(),
        maxPanelDuration: maxPanelDuration.toString(), // Pass maxPanelDuration
        panelRules: panelRules
    });

    const contents = buildContentArray(prompt);

    const modelName = getEffectiveModel("story_parse");
    let maxOutputTokens = 8192;
    try {
        const modelsConfig = getModelsConfig();
        const canonicalModelName = modelName.replace(/^models\//, "");
        const modelConfig = modelsConfig.text_models?.[canonicalModelName];
        if (modelConfig?.max_output_tokens) {
            maxOutputTokens = modelConfig.max_output_tokens;
        }
    } catch (error) {
        logger.warn("[generatePanelsForAllScenes] Failed to get model config, using default maxOutputTokens", {
            error: error instanceof Error ? error.message : String(error),
        });
    }

    try {
        const response = await genAI.models.generateContent({
            model: modelName,
            contents,
            config: {
                responseMimeType: "application/json",
                safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
                maxOutputTokens,
            },
        }, {
            caller: "[generatePanelsForAllScenes]",
            businessDescription: `正在批量生成所有场景的分镜 (${totalScenes}个场景)`,
        });

        const text = response.text || "";
        const finishReason = response.candidates?.[0]?.finishReason;
        if (finishReason === "MAX_TOKENS") {
            const usageMetadata = response.usageMetadata;
            const errorMessage =
                `[generatePanelsForAllScenes] AI response was truncated (MAX_TOKENS). ` +
                `maxOutputTokens: ${maxOutputTokens}, response length: ${text.length} chars. ` +
                (usageMetadata ? `Usage: ${JSON.stringify(usageMetadata)}. ` : "") +
                `Preview: ${text.substring(0, 300)}...`;
            logger.error(errorMessage, {
                model: modelName,
                maxOutputTokens,
                responseLength: text.length,
                finishReason,
                usageMetadata,
                responsePreview: text.substring(0, 1000),
            });
            throw new Error(errorMessage);
        }

        if (!text.trim()) {
            const finishReasonInfo = finishReason ? ` FinishReason: ${finishReason}.` : "";
            throw new Error(`[generatePanelsForAllScenes] Empty response from AI.${finishReasonInfo}`);
        }

        const parsed = parseJsonFromText(text) as unknown;
        const root = resolvePanelsRoot(parsed);
        const resultMap = new Map<number, SceneAnalysisResult>();
        const failed: {
            sceneKey: string;
            sceneData: unknown;
            reason: string;
            type: "missing_or_invalid_scene" | "validation_failed";
        }[] = [];
        for (let i = 0; i < scenes.length; i++) {
            const sceneKey = `scene_${i + 1}`;
            const extracted = extractDataFromSceneData(root, sceneKey);
            if (extracted !== null) {
                try {
                    // Extract and validate panels
                    const rawPanels = extracted.panels || [];
                    if (!Array.isArray(rawPanels)) {
                        logger.warn(`[generatePanelsForAllScenes] Scene ${sceneKey} panels is not an array`);
                        resultMap.set(i, { panels: [] });
                        failed.push({
                            sceneKey,
                            sceneData: extracted,
                            reason: "Panels property is not an array",
                            type: "missing_or_invalid_scene",
                        });
                        continue;
                    }

                    const validatedPanels = validatePanelDurations(rawPanels, maxPanelDuration, `[generatePanelsForAllScenes][${sceneKey}]`);
                    const panelsWithIds = addPanelIds(validatedPanels);
                    resultMap.set(i, { panels: panelsWithIds, narrationSegments: extracted.narrationSegments });
                } catch (validationError) {
                    const message = validationError instanceof Error ? validationError.message : String(validationError);
                    logger.warn(`[generatePanelsForAllScenes] Validation failed for ${sceneKey}, using empty panels`, {
                        sceneKey,
                        reason: message,
                    });
                    failed.push({
                        sceneKey,
                        sceneData: extracted,
                        reason: message,
                        type: "validation_failed",
                    });
                    resultMap.set(i, {
                        panels: [],
                        narrationSegments: extracted.narrationSegments,
                    });
                }
            } else {
                failed.push({
                    sceneKey,
                    sceneData: root[sceneKey],
                    reason: "Missing or invalid scene payload structure",
                    type: "missing_or_invalid_scene",
                });
                resultMap.set(i, { panels: [] });
            }
        }

        if (failed.length > 0) {
            const keys = Object.keys(root);
            logger.warn("[generatePanelsForAllScenes] Missing or invalid result for some scenes", {
                parsedKeys: keys,
                failedScenes: failed.map((f) => f.sceneKey),
                failedTypes: failed.map((f) => ({ sceneKey: f.sceneKey, type: f.type })),
                responseLength: text.length,
                responsePreview: text.substring(0, 300),
                perScene: failed.map((f) => ({
                    key: f.sceneKey,
                    type: f.type,
                    reason: f.reason,
                    received: safeSummary(f.sceneData),
                })),
            });
            for (const { sceneKey } of failed) {
                logger.warn(`[generatePanelsForAllScenes] Missing or invalid result for ${sceneKey}, using empty array`);
            }
            throw new Error(
                `[generatePanelsForAllScenes] AI returned invalid/failed panels for ${failed.length} scene(s): ` +
                `${failed.map((f) => `${f.sceneKey}(${f.type})`).join(", ")}. ` +
                `Parsed keys: [${keys.join(", ")}]. See logs for per-scene reasons and response preview.`
            );
        }

        return resultMap;
    } catch (error) {

        logger.error("[generatePanelsForAllScenes] Batch generation failed:", error as Error);
        throw error;
    }
}

/**
 * Generate gap panels between/before/after existing panels
 */
interface GapPanelResult {
    action: string;
    startFrameDescription?: string;
    shotTimelinePlan?: any; // Keep flexible as we just store it
}

export async function generateGapPanels(
    options: {
        prevAction?: string; // Action of the previous panel (if any)
        nextAction?: string; // Action of the next panel (if any)
        count: number;
        storyContext?: string;
        characters?: AnalyzedCharacter[];
        sanitizationConfig?: {
            episode?: EpisodeSanitizationConfig | null;
            series?: SeriesSanitizationConfig | null;
        };
    }
): Promise<GapPanelResult[]> {
    const { prevAction, nextAction, count, storyContext, characters } = options;

    if (count < 1) return [];

    const characterContext = buildCharacterContext(characters || []);

    const prevPanelInfo = prevAction
        ? `Action: ${prevAction}`
        : "无（这是起始位置）";

    const nextPanelInfo = nextAction
        ? `Action: ${nextAction}`
        : "无（这是结束位置）";

    const storyContextStr = storyContext || "无明确故事概要，请根据前后分镜推断。";

    const template = await getTemplate('generateGapPanels');
    const prompt = buildPrompt(template, {
        storyContext: storyContextStr,
        characterContext: characterContext,
        prevPanelInfo: prevPanelInfo,
        nextPanelInfo: nextPanelInfo,
        count: count.toString()
    });

    const contents = buildContentArray(prompt);

    try {
        const response = await genAI.models.generateContent({
            model: getEffectiveModel("story_parse"),
            contents,
            config: {
                responseMimeType: "application/json",
                safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
            },
        }, {
            caller: "[generateGapPanels]",
            businessDescription: `正在生成 ${count} 个中间分镜`,
        });

        const text = response.text || "";
        if (!text.trim()) {
            throw new Error("Empty response from AI for gap panels");
        }

        const parsed = parseJsonFromText(text) as { panels?: GapPanelResult[] };

        if (parsed && Array.isArray(parsed.panels)) {
            return parsed.panels.slice(0, count).map(p => ({
                action: p.action,
                startFrameDescription: p.startFrameDescription,
                shotTimelinePlan: p.shotTimelinePlan
            }));
        }

        throw new Error("Invalid response format from AI for gap panels");

    } catch (error) {
        // Simple error handling, could add retry/sanitization here similar to other methods
        logger.error("[generateGapPanels] Failed:", error as Error);
        throw error;
    }
}
