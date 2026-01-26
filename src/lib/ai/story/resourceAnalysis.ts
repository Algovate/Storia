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
        outputSchemaSections.push(`  "characters": [
    {
      "name": "角色名",
      "description": "角色简介",
      "appearance": "外貌描述（发型、眼睛、脸型等）",
      "clothing": "服装描述",
      "colors": "主要颜色（如：金色头发，蓝色眼睛，白色衣服）",
      "gender": "性别（male/female/other，根据描述推断）",
      "ageRange": "年龄感（child/teen/adult/elder，根据描述推断）",
      "profession": "职业（可选，从描述中推断）",
      "storyRole": "剧情定位（可选，从描述和剧情推断）",
      "personality": "性格特征（可选，从描述中提取）",
      "seriesCharacterRef": "系列角色名（可选，如匹配系列角色则填写）"
    }
  ]`);
        analysisRequirements.push(`**角色分析：**
1. 提取所有有名字或有具体描述的登场角色，避免重复，同一角色只保留一条。
2. 根据故事描述推断角色的性别（gender）和年龄感（ageRange）。
3. 尝试从角色描述中提取职业（profession）和剧情定位（storyRole）。
4. 提取角色的性格特征（personality）。
5. 视觉描述（appearance, clothing, colors）尽可能详细，以便后续生成一致的角色形象。
6. 如果某字段无法确定，请返回 null。`);
    }

    if (includeLocations) {
        outputSchemaSections.push(`  "locations": [
    {
      "name": "地点名称",
      "description": "地点简介（特点、作用等）",
      "setting": "场景描述（环境、氛围、时间等）",
      "mood": "氛围情绪（如：神秘、温馨、紧张）",
      "seriesLocationRef": "系列地点名（可选，如匹配系列地点则填写）"
    }
  ]`);
        analysisRequirements.push(`**地点分析：**
1. 提取所有对剧情有影响或作为故事发生场所的重要地点，避免重复。
2. 描述地点的物理环境和氛围特征。
3. 不提取仅一笔带过的无关紧要的背景地点。
4. 如果某字段无法确定，请返回 null。`);
    }

    if (includeItems) {
        outputSchemaSections.push(`  "items": [
    {
      "name": "物品名称",
      "description": "物品简介（用途、来源等）",
      "type": "物品类型（如：weapon, vehicle, electronics, key_item, clothing, furniture, other）",
      "appearance": "视觉外观描述（颜色、材质、形状、新旧程度等，用于绘图参考）",
      "storyRole": "剧情作用（可选，如：作案工具、定情信物）",
      "seriesItemRef": "系列物品名（可选，如匹配系列物品则填写）"
    }
  ]`);
        analysisRequirements.push(`**物品分析：**
1. 提取所有对剧情有影响或视觉上显著的物品（不提取背景中无关紧要的杂物），避免重复。
2. 根据故事描述推断物品的类型（type）。
3. 视觉描述（appearance）尽可能详细，以便后续生成一致的物品形象。
4. 如果某字段无法确定，请返回 null。`);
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
                const charList = seriesContext.characters.map(c =>
                    `- **${c.name}**: ${c.description || c.appearance}`
                ).join('\n');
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
- 只有确认完全无关的新元素，才无需设置 ref 字段。
`;
            }
        }

        const template = await getTemplate('analyzeResources');
        return buildPrompt(template, {
            storyText: text,
            seriesContextSection: seriesContextSection,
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
