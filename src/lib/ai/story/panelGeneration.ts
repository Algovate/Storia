import { buildContentArray } from "../config";
import { unifiedAI as genAI } from "../unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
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

function buildNarrationInstruction(preference: "auto" | "low" | "none"): string {
    if (preference === "none") {
        return "旁白控制：不生成 narration 字段，全部用 dialogue 推进剧情。";
    }
    if (preference === "low") {
        return "旁白控制：尽量少用 narration，旁白分镜不超过总数的 20%，优先用 dialogue。";
    }
    return "旁白控制：保持对话与旁白平衡，按剧情需要分配。";
}

/**
 * Build character context string for prompt templates
 */
function buildCharacterContext(characters: AnalyzedCharacter[]): string {
    if (characters.length === 0) {
        return "";
    }
    const charList = characters.map(c =>
        `- **${c.name}**: ${c.description} (外貌: ${c.appearance})`
    ).join('\n');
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
    isSingleScene: boolean = false
): { instruction: string; minShots: number; maxShots: number } {
    const defaultInstruction = isSingleScene
        ? "场景内的分镜数量应适中（通常 3-6 个），足以讲清楚该场景的情节。"
        : "每个场景内的分镜数量应适中（通常 3-6 个），足以讲清楚该场景的情节。";
    
    let minShots = 3;
    let maxShots = 6;

    if (sceneEffectiveDuration > 0) {
        const targetShots = Math.max(1, Math.round(sceneEffectiveDuration / 10));
        minShots = Math.max(1, targetShots - 1);
        maxShots = targetShots + 1;

        const instruction = isSingleScene
            ? `本场景参考分镜数：${minShots} - ${maxShots} 个（基于时长参考 ${sceneEffectiveDuration}s）。这是一个软性建议，如果需要更多分镜来保证质量，请随意调整。`
            : `每个场景参考分镜数：${minShots} - ${maxShots} 个（基于时长参考 ${sceneEffectiveDuration}s）。这是一个软性建议，如果需要更多分镜来保证质量，请随意调整。`;

        return { instruction, minShots, maxShots };
    }

    return { instruction: defaultInstruction, minShots, maxShots };
}

/**
 * Validate and clamp panel durations to maximum 10 seconds
 */
function validatePanelDurations(panels: AnalyzedPanel[], logPrefix: string = "[validatePanelDurations]"): AnalyzedPanel[] {
    return panels.map(p => {
        const originalDuration = p.estimatedDuration || 5;
        let finalDuration = originalDuration;

        if (finalDuration > 10) {
            logger.warn(`${logPrefix} Clamping panel duration from ${finalDuration}s to 10s. Action: ${p.action.slice(0, 20)}...`);
            finalDuration = 10;
        }

        return {
            ...p,
            estimatedDuration: finalDuration
        };
    });
}


export async function generatePanelsForScene(
    scene: AnalyzedScene,
    options: GeneratePanelsOptions
): Promise<AnalyzedPanel[]> {
    const characters = options.characters || [];
    const representationLabel = options.representationType
        ? getRepresentationTypeLabel(options.representationType)
        : "通用";
    const narrationInstruction = buildNarrationInstruction(options.narrationPreference || "auto");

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

    // Build quantity instruction
    const { instruction: quantityInstruction, minShots, maxShots } = buildQuantityInstruction(
        sceneEffectiveDuration,
        true // isSingleScene
    );

    if (sceneEffectiveDuration > 0) {
        logger.debug(`[generatePanelsForScene] Scene Pacing Guide: ${sceneEffectiveDuration}s (Soft Limit) for scene "${scene.name}". Suggesting ${minShots}-${maxShots} shots.`);
    } else {
        logger.debug(`[generatePanelsForScene] No duration guidance. Effective: ${sceneEffectiveDuration}, Target: ${baseTargetDuration}`);
    }

    // Build context strings using helper functions
    const characterContext = buildCharacterContext(characters);
    const itemContext = buildItemContext(options.items || []);
    const scriptContext = buildScriptContext(options.storySummary, options.storyText);

    // Calculate per-panel target duration
    // User requested explicit default to 10s
    const targetPanelDuration = 10;

    const template = await getTemplate('generatePanelsForScene');
    const prompt = buildPrompt(template, {
        sceneName: scene.name,
        sceneDescription: scene.description,
        sceneMood: scene.mood,
        sceneSetting: scene.setting || '',
        sceneReason: scene.sceneReason || '未知',
        representationLabel: representationLabel,
        characterContext: characterContext,
        itemContext: itemContext,
        scriptContext: scriptContext,
        narrationInstruction: narrationInstruction,
        quantityInstruction: quantityInstruction,
        targetDuration: sceneBaseDuration.toString(),     // Scene-level target
        effectiveDuration: sceneEffectiveDuration.toString(), // Scene-level effective (with buffer)
        editingBuffer: editingBuffer.toString(),
        targetPanelDuration: targetPanelDuration.toString() // NEW: Explicit per-panel target
    });

    const contents = buildContentArray(prompt);

    try {
        // Build business description for feedback
        let businessDescription = "正在生成分镜";
        if (options.sceneIndex !== undefined && options.totalScenes !== undefined) {
            businessDescription = `正在为场景 ${options.sceneIndex + 1}/${options.totalScenes} 生成分镜`;
        }

        const response = await genAI.models.generateContent({
            model: getEffectiveModel("story_parse", "text"),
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

        const parsed = parseJsonFromText(text) as { panels: AnalyzedPanel[] };

        // Post-processing: Enforce Duration Limits
        return validatePanelDurations(parsed.panels || [], "[generatePanelsForScene]");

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
                const sanitizedPrompt = buildPrompt(template, {
                    sceneName: scene.name,
                    sceneDescription: sanitizedDesc,
                    sceneMood: scene.mood,
                    sceneSetting: scene.setting || '',
                    sceneReason: scene.sceneReason || '未知',
                    representationLabel: representationLabel,
                    characterContext: characterContext,
                    itemContext: itemContext,
                    scriptContext: scriptContext,
                    narrationInstruction: narrationInstruction,
                    quantityInstruction: quantityInstruction
                });
                const retryContents = buildContentArray(sanitizedPrompt);
                const retryResponse = await genAI.models.generateContent({
                    model: getEffectiveModel("story_parse", "text"),
                    contents: retryContents,
                    config: { responseMimeType: "application/json", safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS },
                });
                const retryText = retryResponse.text || "";
                if (!retryText.trim()) throw new Error("Empty response after sanitization");
                const parsedRetry = parseJsonFromText(retryText) as { panels: AnalyzedPanel[] };
                return parsedRetry.panels || [];
            } catch (retryErr) {
                logger.error("[generatePanelsForScene] Retry failed:", retryErr as Error);
                throw error;
            }
        }
        throw error;
    }
}

/**
 * Generate panels for all scenes in a single AI call
 * Returns a map of scene index to panels array
 */
export async function generatePanelsForAllScenes(
    scenes: AnalyzedScene[],
    options: GeneratePanelsOptions
): Promise<Map<number, AnalyzedPanel[]>> {
    if (scenes.length === 0) {
        return new Map();
    }

    const characters = options.characters || [];
    const representationLabel = options.representationType
        ? getRepresentationTypeLabel(options.representationType)
        : "通用";
    const narrationInstruction = buildNarrationInstruction(options.narrationPreference || "auto");

    // Editing buffer support: calculate effective duration for AI
    const editingBuffer = options.editingBuffer || 1.0;
    const baseTargetDuration = options.targetDuration || 0;
    const totalScenes = scenes.length;

    // Calculate scene duration budgets
    const { sceneBaseDuration, sceneEffectiveDuration } = calculateSceneDurations(
        baseTargetDuration,
        totalScenes,
        editingBuffer
    );

    // Build quantity instruction
    const { instruction: quantityInstruction } = buildQuantityInstruction(
        sceneEffectiveDuration,
        false // isSingleScene
    );

    // Build context strings using helper functions
    const characterContext = buildCharacterContext(characters);
    const itemContext = buildItemContext(options.items || []);
    const scriptContext = buildScriptContext(options.storySummary, options.storyText);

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
        sceneEffectiveDuration: sceneEffectiveDuration.toString()
    });

    const contents = buildContentArray(prompt);

    try {
        const response = await genAI.models.generateContent({
            model: getEffectiveModel("story_parse", "text"),
            contents,
            config: {
                responseMimeType: "application/json",
                safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
            }
        }, {
            caller: "[generatePanelsForAllScenes]",
            businessDescription: `正在批量生成所有场景的分镜 (${totalScenes}个场景)`,
        });

        const text = response.text || "";
        if (!text.trim()) {
            throw new Error("Empty response from AI");
        }

        const parsed = parseJsonFromText(text) as Record<string, { panels?: AnalyzedPanel[] }>;

        // Convert to Map<sceneIndex, panels[]>
        const resultMap = new Map<number, AnalyzedPanel[]>();
        for (let i = 0; i < scenes.length; i++) {
            const sceneKey = `scene_${i + 1}`;
            const sceneData = parsed[sceneKey];

            if (sceneData && Array.isArray(sceneData.panels)) {
                // Post-process panels: enforce duration limits
                const validatedPanels = validatePanelDurations(
                    sceneData.panels,
                    `[generatePanelsForAllScenes] scene_${i + 1}`
                );
                resultMap.set(i, validatedPanels);
            } else {
                logger.warn(`[generatePanelsForAllScenes] Missing or invalid result for ${sceneKey}, using empty array`);
                resultMap.set(i, []);
            }
        }

        return resultMap;
    } catch (error) {
        logger.error("[generatePanelsForAllScenes] Batch generation failed:", error as Error);
        throw error;
    }
}
