import { parseJsonFromText } from "../jsonUtils";
import { safeGenerateContent } from "../safeGenerator";
import type { SeriesContext, AnalyzedCharacter } from "./types";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";
import { getTemplate, buildPrompt } from "./templateUtils";

export interface AnalyzeCharactersOptions {
    seriesContext?: SeriesContext;
    sanitizationConfig?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    };
}

export async function analyzeCharacters(
    storyText: string,
    options?: AnalyzeCharactersOptions
): Promise<AnalyzedCharacter[]> {
    const seriesContext = options?.seriesContext;

    const createPrompt = async (text: string) => {
        // Build series context section if available
        let seriesContextSection = "";
        if (seriesContext && seriesContext.characters.length > 0) {
            const charList = seriesContext.characters.map(c =>
                `- **${c.name}**: ${c.description || c.appearance}`
            ).join('\n');

            seriesContextSection = `
    **【系列资产库】** 本剧集属于一个系列，以下是系列已有的角色：
    
    ${charList}
    
    **【重要规则】**：
    - **系列资产优先匹配**：请仔细比对故事角色与【系列资产库】。如果故事角色与系列角色匹配（包括名字相同、名字相似、简称、绰号，或根据描述明显是同一人），**必须**设置 \`seriesCharacterRef\` 为对应的**完整系列角色名**。
        - 例如：如果系列角色是 "Li Meng"，故事中出现 "Officer Li" 或 "Meng"，且描述相符，请设置 \`seriesCharacterRef: "Li Meng"\`。
    - 只有确认完全无关的新角色，才无需设置 ref 字段。
    `;
        }

        const template = await getTemplate('analyzeCharacters');
        return buildPrompt(template, {
            storyText: text,
            seriesContextSection: seriesContextSection
        });
    };

    const responseText = await safeGenerateContent(storyText, createPrompt, {
        modelKey: "story_parse",
        logPrefix: "[analyzeCharacters]",
        sanitizationConfig: options?.sanitizationConfig
    });

    const parsed = parseJsonFromText(responseText) as { characters: AnalyzedCharacter[] };
    return parsed.characters || [];
}
