import { buildContentArray } from "../config";
import { unifiedAI as genAI } from "../unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { getTemplate, buildPrompt } from "./templateUtils";
import { logger } from "@/lib/infra/logger";
import { parseJsonFromText } from "../jsonUtils";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "../safetySettings";
import { sanitizeContent } from "../contentSanitizer";
import type { AnalyzedCharacter, AnalyzedScene, AnalyzedPanel } from "./types";
import { getRepresentationTypeLabel, type RepresentationType } from "@/lib/style/profiles";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";
import { findTextRange, rangesOverlap } from "@/lib/story/textHighlighting";

export interface GeneratePanelsOptions {
    characters: AnalyzedCharacter[]; // REQUIRED: Strong dependency
    stylePreset?: string;    // Visual style (informational for prompt tone)
    representationType?: RepresentationType;
    narrationPreference?: "auto" | "low" | "none";
    targetDuration?: number; // Total episode target duration, used to estimate panel count per scene
    sceneCount?: number; // Total scenes in episode, to allocate panel budget
    editingBuffer?: number; // Multiplier for generating extra material (e.g., 2.0 = 2x footage)
    scriptText?: string;
    scriptBeats?: { id: string; title: string; summary: string; cameraHint?: string; reference?: string; }[];
    scriptDetailLevel?: string;
    storyText?: string; // Original story text for beat filtering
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
 * Filter beats that are relevant to a specific scene based on text matching
 * Uses scene.evidenceRefs and beats.reference to find overlapping text ranges
 */
function filterBeatsForScene(
    scene: AnalyzedScene,
    beats: { id: string; title: string; summary: string; cameraHint?: string; reference?: string; }[],
    storyText?: string
): { id: string; title: string; summary: string; cameraHint?: string; reference?: string; }[] {
    if (!beats || beats.length === 0) {
        return [];
    }

    // If no storyText or scene evidenceRefs, return all beats (fallback behavior)
    if (!storyText || !scene.evidenceRefs || scene.evidenceRefs.length === 0) {
        logger.warn(`[filterBeatsForScene] No storyText or scene evidenceRefs, returning all ${beats.length} beats for scene "${scene.name}"`);
        return beats;
    }

    // Extract scene evidence content
    const sceneEvidenceContents: string[] = [];
    for (const ref of scene.evidenceRefs) {
        if (ref && typeof ref === 'object' && 'content' in ref) {
            const content = String(ref.content);
            if (content.trim()) {
                sceneEvidenceContents.push(content);
            }
        }
    }

    if (sceneEvidenceContents.length === 0) {
        logger.warn(`[filterBeatsForScene] No valid evidence content in scene "${scene.name}", returning all ${beats.length} beats`);
        return beats;
    }

    // Find text ranges for scene evidence
    const sceneRanges = sceneEvidenceContents
        .map(content => findTextRange(storyText, content))
        .filter((range): range is NonNullable<typeof range> => range !== null);

    if (sceneRanges.length === 0) {
        logger.warn(`[filterBeatsForScene] Could not find text ranges for scene evidence, returning all ${beats.length} beats for scene "${scene.name}"`);
        return beats;
    }

    // Filter beats by checking if their reference overlaps with scene evidence ranges
    const filteredBeats = beats.filter(beat => {
        if (!beat.reference || !beat.reference.trim()) {
            // If beat has no reference, include it (might be relevant)
            return true;
        }

        const beatRange = findTextRange(storyText, beat.reference);
        if (!beatRange) {
            // If we can't find the beat's reference in storyText, include it (fallback)
            return true;
        }

        // Check if beat range overlaps with any scene evidence range
        const overlaps = sceneRanges.some(sceneRange => rangesOverlap(beatRange, sceneRange));

        if (overlaps) {
            logger.debug(`[filterBeatsForScene] Beat "${beat.id}" matches scene "${scene.name}"`);
        }

        return overlaps;
    });

    logger.info(`[filterBeatsForScene] Filtered ${beats.length} beats to ${filteredBeats.length} for scene "${scene.name}"`);
    return filteredBeats;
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
    const effectiveDuration = Math.round(baseTargetDuration * editingBuffer);

    // Panel budget estimation
    let quantityInstruction = "场景内的分镜数量应适中（通常 3-6 个），足以讲清楚该场景的情节。";

    // If targetDuration is provided, try to guide the pace (using effectiveDuration for allocation)
    if (effectiveDuration && options.sceneCount && options.sceneCount > 0) {
        // Average duration allocated per scene (use effective, not target)
        const avgSceneTime = effectiveDuration / options.sceneCount;

        // Target ~7s per shot for a more cinematic, less rushed feel
        // If it's a very short scene (e.g. < 10s), still ensure at least 1-2 shots
        const targetShots = Math.max(2, Math.round(avgSceneTime / 7));

        // Give a range to allow creative flexibility
        // e.g. target 4 -> range 3-5
        const minShots = Math.max(1, targetShots - 1);
        const maxShots = targetShots + 1;

        quantityInstruction = `本场景建议设计 ${minShots} - ${maxShots} 个分镜（基于总时长和场景数估算的节奏）。请尽量控制数量在此范围内。`;

        logger.info(`[generatePanelsForScene] Target pacing: ${effectiveDuration}s / ${options.sceneCount} scenes = ${avgSceneTime.toFixed(1)}s/scene. Suggesting ${minShots}-${maxShots} shots. (Buffer: ${editingBuffer}x)`);
    }

    // Build character context
    let characterContext = "";
    if (characters.length > 0) {
        const charList = characters.map(c =>
            `- **${c.name}**: ${c.description} (外貌: ${c.appearance})`
        ).join('\n');
        characterContext = `
    **【可用角色列表】**：
    ${charList}
    
    **重要约束**：
    1. \`charactersOnScreen\` 字段必须严格使用上述列表中的名字。
    2. 如果画面中出现了列表外的"路人"，请不要将其列入 \`charactersOnScreen\`，除非他们有重要戏份。
    3. Action 描述中涉及角色动作时，请确保符合其性格特征。`;
    }

    let scriptContext = "";
    if (options.scriptBeats && options.scriptBeats.length > 0) {
        // Filter beats to only include those relevant to this scene
        const filteredBeats = filterBeatsForScene(scene, options.scriptBeats, options.storyText);

        if (filteredBeats.length > 0) {
            const beatSummary = filteredBeats.map(b =>
                `- [${b.id}] ${b.title} (${b.summary}) ${b.cameraHint ? `[镜头建议: ${b.cameraHint}]` : ''}`
            ).join('\n');
            scriptContext = `
        **【参考剧本 Beats】**：
        以下是剧本节拍，请重点参考这些 Beats 中的视觉描述和镜头建议来设计分镜：
        ${beatSummary}
        
        **要求**：
        - 如果 Beat 中有明确的 cameraHint，请尽量采纳。
        - 分镜应覆盖这些 Beats 的关键内容。`;
        } else {
            logger.info(`[generatePanelsForScene] No beats matched scene "${scene.name}", using scriptText fallback if available`);
            // Fallback to scriptText if no beats match
            if (options.scriptText) {
                scriptContext = `
        **【参考原剧本】**：
        ${options.scriptText.slice(0, 1000)}...
        `;
            }
        }
    } else if (options.scriptText) {
        scriptContext = `
        **【参考原剧本】**：
        ${options.scriptText.slice(0, 1000)}...
        `;
    }

    const template = await getTemplate('generatePanelsForScene');
    const prompt = buildPrompt(template, {
        sceneName: scene.name,
        sceneDescription: scene.description,
        sceneMood: scene.mood,
        sceneSetting: scene.setting,
        sceneReason: scene.sceneReason || '未知',
        representationLabel: representationLabel,
        characterContext: characterContext,
        scriptContext: scriptContext,
        narrationInstruction: narrationInstruction,
        quantityInstruction: quantityInstruction,
        targetDuration: baseTargetDuration.toString(),
        effectiveDuration: effectiveDuration.toString(),
        editingBuffer: editingBuffer.toString()
    });

    const contents = buildContentArray(prompt);

    try {
        const response = await genAI.models.generateContent({
            model: getEffectiveModel("story_parse", "text"),
            contents,
            config: {
                responseMimeType: "application/json",
                safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
            },
        });

        const text = response.text || "";
        if (!text.trim()) {
            throw new Error("Empty response from AI");
        }

        const parsed = parseJsonFromText(text) as { panels: AnalyzedPanel[] };
        return parsed.panels || [];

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
                    sceneSetting: scene.setting,
                    sceneReason: scene.sceneReason || '未知',
                    representationLabel: representationLabel,
                    characterContext: characterContext,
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
