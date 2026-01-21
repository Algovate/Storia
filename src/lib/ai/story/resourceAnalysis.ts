import { parseJsonFromText } from "../jsonUtils";
import { safeGenerateContent } from "../safeGenerator";
import type { SeriesContext, AnalyzedCharacter, AnalyzedLocation, AnalyzedItem } from "./types";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";
import { getTemplate, buildPrompt } from "./templateUtils";

export interface AnalyzeResourcesOptions {
    seriesContext?: SeriesContext;
    sanitizationConfig?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    };
}

export interface AnalyzedResources {
    characters: AnalyzedCharacter[];
    locations: AnalyzedLocation[];
    items: AnalyzedItem[];
}

/**
 * Analyzes all resources (characters, locations, items) from story text in a single AI call
 */
export async function analyzeResources(
    storyText: string,
    options?: AnalyzeResourcesOptions
): Promise<AnalyzedResources> {
    const seriesContext = options?.seriesContext;

    const createPrompt = async (text: string) => {
        // Build series context sections
        let seriesContextSection = "";

        if (seriesContext) {
            const sections: string[] = [];

            if (seriesContext.characters.length > 0) {
                const charList = seriesContext.characters.map(c =>
                    `- **${c.name}**: ${c.description || c.appearance}`
                ).join('\n');
                sections.push(`**角色资产**:\n${charList}`);
            }

            if (seriesContext.locations.length > 0) {
                const locList = seriesContext.locations.map(l =>
                    `- **${l.name}**: ${l.description || l.setting || "无描述"}`
                ).join('\n');
                sections.push(`**地点资产**:\n${locList}`);
            }

            if (seriesContext.items.length > 0) {
                const itemList = seriesContext.items.map(i =>
                    `- **${i.name}**: ${i.description || "无描述"}`
                ).join('\n');
                sections.push(`**物品资产**:\n${itemList}`);
            }

            if (sections.length > 0) {
                seriesContextSection = `
**【系列资产库】** 本剧集属于一个系列，以下是系列已有资产：

${sections.join('\n\n')}

**【重要规则】**：
- **资产优先匹配**：请仔细比对故事中的元素与【系列资产库】。如果匹配（名字相同、相似、简称、绰号，或根据描述明显是相同对象），**必须**设置相应的 \`series*Ref\` 字段为对应的**完整系列资产名**。
- 只有确认完全无关的新元素，才无需设置 ref 字段。
`;
            }
        }

        const template = await getTemplate('analyzeResources');
        return buildPrompt(template, {
            storyText: text,
            seriesContextSection: seriesContextSection
        });
    };

    const responseText = await safeGenerateContent(storyText, createPrompt, {
        modelKey: "story_parse",
        logPrefix: "[analyzeResources]",
        sanitizationConfig: options?.sanitizationConfig
    });

    const parsed = parseJsonFromText(responseText) as {
        characters?: AnalyzedCharacter[];
        locations?: AnalyzedLocation[];
        items?: AnalyzedItem[];
    };

    return {
        characters: parsed.characters || [],
        locations: parsed.locations || [],
        items: parsed.items || [],
    };
}
