import { buildContentArray } from "../../geminiConfig";
import { unifiedAI as genAI } from "../unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { parseJsonFromText } from "../jsonUtils";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "../safetySettings";
import { safeGenerateContent } from "../safeGenerator";
import type { SeriesContext, AnalyzedItem } from "./types";

export interface AnalyzeItemsOptions {
    seriesContext?: SeriesContext;
}

export async function analyzeItems(
    storyText: string,
    options?: AnalyzeItemsOptions
): Promise<AnalyzedItem[]> {
    const seriesContext = options?.seriesContext;

    const createPrompt = (text: string) => {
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

        return `你是一个专业的剧本分析师。请分析以下故事内容，提取所有重要的道具、物品、车辆或关键物体（Items）。
  
  故事内容：
  ${text}

  ${seriesContextSection}

  请以 JSON 格式输出，格式如下：
  {
    "items": [
      {
        "name": "物品名称",
        "description": "物品简介（用途、来源等）",
        "type": "物品类型（如：weapon, vehicle, electronics, key_item, clothing, furniture, other）",
        "appearance": "视觉外观描述（颜色、材质、形状、新旧程度等，用于绘图参考）",
        "storyRole": "剧情作用（可选，如：作案工具、定情信物）",
        "seriesItemRef": "系列物品名（可选，如匹配系列物品则填写）"
      }
    ]
  }
  
  要求：
  1. 提取所有对剧情有影响或视觉上显著的物品（不提取背景中无关紧要的杂物）。
  2. 根据故事描述推断物品的类型（type）。
  3. 视觉描述（appearance）需要尽可能详细，以便后续生成一致的物品形象。
  4. 只输出 JSON，不要其他解释。`;
    };

    const responseText = await safeGenerateContent(storyText, createPrompt, {
        modelKey: "story_parse",
        logPrefix: "[analyzeItems]"
    });

    const parsed = parseJsonFromText(responseText) as { items: AnalyzedItem[] };
    return parsed.items || [];
}
