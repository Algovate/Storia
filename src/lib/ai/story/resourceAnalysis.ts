import { parseJsonFromText } from "../jsonUtils";
import { safeGenerateContent } from "../safeGenerator";
import type { SeriesContext, AnalyzedCharacter, AnalyzedLocation, AnalyzedItem } from "./types";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";
import { getTemplate, buildPrompt } from "./templateUtils";
import { CHARACTER_SCHEMA, CHARACTER_REQUIREMENTS, LOCATION_SCHEMA, LOCATION_REQUIREMENTS, ITEM_SCHEMA, ITEM_REQUIREMENTS } from "./promptConfigs";

export interface AnalyzeResourcesOptions {
    seriesContext?: SeriesContext;
    characterHints?: string[];
    sanitizationConfig?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    };
    output?: {
        includeCharacters?: boolean;
        includeLocations?: boolean;
        includeItems?: boolean;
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
    const outputOptions = options?.output;
    let includeCharacters = outputOptions?.includeCharacters ?? true;
    const includeLocations = outputOptions?.includeLocations ?? true;
    const includeItems = outputOptions?.includeItems ?? true;

    if (!includeCharacters && !includeLocations && !includeItems) {
        includeCharacters = true;
    }

    const outputSchemaSections: string[] = [];
    const analysisRequirements: string[] = [];

    if (includeCharacters) {
        outputSchemaSections.push(CHARACTER_SCHEMA);
        analysisRequirements.push(CHARACTER_REQUIREMENTS);
    }

    if (includeLocations) {
        outputSchemaSections.push(LOCATION_SCHEMA);
        analysisRequirements.push(LOCATION_REQUIREMENTS);
    }

    if (includeItems) {
        outputSchemaSections.push(ITEM_SCHEMA);
        analysisRequirements.push(ITEM_REQUIREMENTS);
    }

    const outputSchema = `{
${outputSchemaSections.join(',\n')}
}`;
    const analysisRequirementsText = analysisRequirements.join("\n\n");
    const requiredFields = [
        includeCharacters ? "characters" : null,
        includeLocations ? "locations" : null,
        includeItems ? "items" : null,
    ].filter(Boolean) as string[];
    const outputFieldsNote = `必须返回 ${requiredFields.join("、")} 数组，即使为空。`;

    const createPrompt = async (text: string) => {
        // Build series context sections
        let seriesContextSection = "";

        if (seriesContext) {
            const sections: string[] = [];

            if (includeCharacters && seriesContext.characters.length > 0) {
                const charList = seriesContext.characters.map(c => {
                    let charInfo = `- **${c.name}**: ${c.description || c.appearance}`;

                    if (c.forms && c.forms.length > 0) {
                        const formsList = c.forms.map(f =>
                            `  - ${f.isDefault ? '【默认】' : ''}**${f.name}**: ${f.appearance}`
                        ).join('\n');
                        charInfo += `\n${formsList}`;
                    }

                    return charInfo;
                }).join('\n');
                sections.push(`**角色资产**:\n${charList}`);
            }

            if (includeLocations && seriesContext.locations.length > 0) {
                const locList = seriesContext.locations.map(l =>
                    `- **${l.name}**: ${l.description || l.setting || "无描述"}`
                ).join('\n');
                sections.push(`**地点资产**:\n${locList}`);
            }

            if (includeItems && seriesContext.items.length > 0) {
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
- **多形态角色特殊规则**：如果系列角色有多个形态，故事中可能用不同名字指代该角色（例如："狐狸"和"书生"都指代"狐狸书生"角色）。遇到此情况时：
  1) **只提取一个角色条目**
  2) **name** - 保持剧本中的实际称呼（如剧本写"狐狸"就用"狐狸"）
  3) **seriesCharacterRef** - 必须填写系列角色的完整名称（如"狐狸书生"）
  4) **seriesCharacterForms** - 若剧情有形态切换，填写出现过的形态数组（如["狐形","书生形态"]），名称必须与系列资产完全一致
  5) **seriesCharacterForm** - 仅在单一形态时填写（兼容字段）
  6) **示例**:
     - 单形态: {name: "狐狸", seriesCharacterRef: "狐狸书生", seriesCharacterForm: "狐形"}
     - 多形态: {name: "狐狸", seriesCharacterRef: "狐狸书生", seriesCharacterForms: ["狐形","书生形态"]}
  7) **绝对不要**为同一角色创建多个条目
- 只有确认完全无关的新元素，才无需设置 ref 字段。
`;
            }
        }

        let characterHintsSection = "";
        if (includeCharacters && options?.characterHints && options.characterHints.length > 0) {
            characterHintsSection = `
**【角色提取限制】**：请仅提取与以下角色提示相匹配的角色（包含名字全称或部分名称匹配）：${options.characterHints.join('、')}。请忽略其他未提及的角色。
`;
        }

        const template = await getTemplate('analyzeResources');
        return buildPrompt(template, {
            storyText: text,
            seriesContextSection: seriesContextSection,
            characterHintsSection: characterHintsSection,
            outputSchema: outputSchema,
            analysisRequirements: analysisRequirementsText,
            outputFieldsNote: outputFieldsNote,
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
