import { parseJsonFromText } from "../jsonUtils";
import { safeGenerateContent } from "../safeGenerator";
import type { AnalyzedCharacter, AnalyzedScene } from "./types";
import { getRepresentationTypeLabel, type RepresentationType } from "@/lib/style/profiles";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";
import { getTemplate, buildPrompt } from "./templateUtils";
import { getDetailGuidance, buildToneLine } from "./scriptUtils";
import type { ScriptDetailLevel } from "@/types/script";

/**
 * Result of scene splitting operation, optionally including story summary
 */
export interface SplitScenesResult {
    scenes: AnalyzedScene[];
    storySummary?: string; // Story summary/outline (not a full script) - used as context for panel generation
}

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
    /** Script detail level (default: "medium") */
    scriptDetailLevel?: ScriptDetailLevel;
    /** Tone for script generation */
    tone?: string;
    /** Sanitization configuration */
    sanitizationConfig?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    };
}

/**
 * Split story into scenes and optionally generate story summary in a single operation
 * 
 * @param storyText - The story text to split
 * @param options - Options for scene splitting and story summary generation
 * @returns Result containing scenes and optional storySummary
 */
export async function splitScenes(
    storyText: string,
    options?: SplitScenesOptions
): Promise<SplitScenesResult> {
    const characters = options?.characters || [];
    const representationLabel = options?.representationType
        ? getRepresentationTypeLabel(options.representationType)
        : "通用";
    
    // Script generation parameters (default to medium detail level)
    const detailLevel = options?.scriptDetailLevel || "medium";
    const detail = getDetailGuidance(detailLevel, "[splitScenes]");
    const toneLine = buildToneLine(options?.tone);

    /**
     * Build character context string for prompt
     */
    const buildCharacterContext = (): string => {
        if (characters.length === 0) {
            return "";
        }
        
        const charList = characters.map(c => `- ${c.name}: ${c.description}`).join('\n');
        return `
    **【已知角色列表】**：
    ${charList}
    
    **重要**：请在拆分场景时，参考上述角色列表，确保场景描述中出现的人物名字与列表中保持一致。不要随意创造新名字。`;
    };

    const createPrompt = async (text: string) => {
        const template = await getTemplate('splitScenes');
        return buildPrompt(template, {
            storyText: text,
            representationLabel: representationLabel,
            characterContext: buildCharacterContext(),
            toneLine: toneLine,
            detailLevel: detailLevel,
            detailDescription: detail.description,
            minWords: detail.minWords.toString(),
            maxWords: detail.maxWords.toString(),
        });
    };

    const responseText = await safeGenerateContent(storyText, createPrompt, {
        modelKey: "story_parse",
        logPrefix: "[splitScenes]",
        sanitizationConfig: options?.sanitizationConfig
    });

    const parsed = parseJsonFromText(responseText) as { 
        scenes?: AnalyzedScene[];
        scriptText?: string; // Template still uses scriptText, we'll map it to storySummary
    };
    
    // Normalize and return result
    // Map scriptText from template to storySummary in our interface
    return {
        scenes: parsed.scenes || [],
        storySummary: parsed.scriptText?.trim() || undefined,
    };
}
