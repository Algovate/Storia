import { parseJsonFromText } from "../jsonUtils";
import { safeGenerateContent } from "../safeGenerator";
import type { SeriesContext, AnalyzedItem } from "./types";
import { getTemplate, buildPrompt } from "./templateUtils";

export interface AnalyzeItemsOptions {
    seriesContext?: SeriesContext;
}

export async function analyzeItems(
    storyText: string,
    options?: AnalyzeItemsOptions
): Promise<AnalyzedItem[]> {
    const seriesContext = options?.seriesContext;

    const createPrompt = async (text: string) => {
        // Build series context section if available
        let seriesContextSection = "";
        if (seriesContext && seriesContext.items && seriesContext.items.length > 0) {
            const itemList = seriesContext.items.map(i =>
                `- **${i.name}**: ${i.description || "无描述"}`
            ).join('\n');

            seriesContextSection = `
    **【系列资产库】** 本剧集属于一个系列，以下是系列已有的重要物品：
    
    ${itemList}
    
    **【重要规则】**：
    - **系列资产优先匹配**：请仔细比对故事中出现的物品与【系列资产库】。如果故事物品与系列物品匹配（包括名字相同、别名、或根据描述明显是同一物品），**必须**设置 \`seriesItemRef\` 为对应的**完整系列物品名**。
    - 只有确认完全无关的新物品，才无需设置 ref 字段。
    `;
        }

        const template = await getTemplate('analyzeItems');
        return buildPrompt(template, {
            storyText: text,
            seriesContextSection: seriesContextSection
        });
    };

    const responseText = await safeGenerateContent(storyText, createPrompt, {
        modelKey: "story_parse",
        logPrefix: "[analyzeItems]"
    });

    const parsed = parseJsonFromText(responseText) as { items: AnalyzedItem[] };
    return parsed.items || [];
}
