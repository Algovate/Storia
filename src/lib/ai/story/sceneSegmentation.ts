import { parseJsonFromText } from "../jsonUtils";
import { safeGenerateContent } from "../safeGenerator";
import type { AnalyzedCharacter, AnalyzedScene } from "./types";
import { getRepresentationTypeLabel, type RepresentationType } from "@/lib/style/profiles";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";
import { getTemplate, buildPrompt } from "./templateUtils";

/**
 * Options for scene splitting operation
 */
export interface SplitScenesOptions {
    /** Known characters for context injection and consistency */
    characters?: AnalyzedCharacter[];
    /** Target duration for pacing estimation */
    targetDuration?: number;
    /** Representation type (e.g., manga, anime, live-action) */
    representationType?: RepresentationType;
    /** Script detail level */
    scriptDetailLevel?: string;
    /** Script beats for additional context */
    scriptBeats?: unknown[]; // Type 'ScriptBeat[]' from types/script
    /** Sanitization configuration */
    sanitizationConfig?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    };
}

export async function splitScenes(
    storyText: string,
    options?: SplitScenesOptions
): Promise<AnalyzedScene[]> {
    const characters = options?.characters || [];
    const scriptBeats = options?.scriptBeats || [];
    const representationLabel = options?.representationType
        ? getRepresentationTypeLabel(options.representationType)
        : "通用";

    const createPrompt = async (text: string) => {
        // Build character context string
        let characterContext = "";
        if (characters.length > 0) {
            const charList = characters.map(c => `- ${c.name}: ${c.description}`).join('\n');
            characterContext = `
    **【已知角色列表】**：
    ${charList}
    
    **重要**：请在拆分场景时，参考上述角色列表，确保场景描述中出现的人物名字与列表中保持一致。不要随意创造新名字。`;
        }

        // Build script beats context string
        let beatsContext = "";
        if (scriptBeats.length > 0) {
            // We assume scriptBeats is an array of objects with a summary or title
            // Type is unknown[] in interface but logically ScriptBeat[]
            const beatsSummary = scriptBeats.map((b: any, i) =>
                `${i + 1}. ${(b.title || "")} ${(b.summary || "").substring(0, 50)}...`
            ).join('\n');

            beatsContext = `
    **【参考剧本 Beats】**：
    以下是故事的参考节奏点（Beats），你可以参考这些点的划分来确定场景边界，但不必严格一一对应（一个场景可能包含多个 Beat）：
    ${beatsSummary}`;
        }

        const template = await getTemplate('splitScenes');
        return buildPrompt(template, {
            storyText: text,
            representationLabel: representationLabel,
            characterContext: characterContext,
            beatsContext: beatsContext
        });
    };

    const responseText = await safeGenerateContent(storyText, createPrompt, {
        modelKey: "story_parse",
        logPrefix: "[splitScenes]",
        sanitizationConfig: options?.sanitizationConfig
    });

    const parsed = parseJsonFromText(responseText) as { scenes: AnalyzedScene[] };
    return parsed.scenes || [];
}
