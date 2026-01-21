import { parseJsonFromText } from "../jsonUtils";
import { safeGenerateContent } from "../safeGenerator";
import type { AnalyzedCharacter, AnalyzedScene } from "./types";
import { getRepresentationTypeLabel, type RepresentationType } from "@/lib/style/profiles";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";
import { getTemplate, buildPrompt } from "./templateUtils";
import { logger } from "@/lib/infra/logger";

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

        const template = await getTemplate('splitScenes');
        return buildPrompt(template, {
            storyText: text,
            representationLabel: representationLabel,
            characterContext: characterContext,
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
