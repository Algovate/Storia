import { buildContentArray } from "../../geminiConfig";
import { unifiedAI as genAI } from "../unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { logger } from "@/lib/logger";
import { parseJsonFromText } from "../jsonUtils";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "../safetySettings";
import { sanitizeContent } from "../contentSanitizer";
import type { SeriesContext, AnalyzedCharacter } from "./types";

export interface AnalyzeCharactersOptions {
    seriesContext?: SeriesContext;
}

export async function analyzeCharacters(
    storyText: string,
    options?: AnalyzeCharactersOptions
): Promise<AnalyzedCharacter[]> {
    const seriesContext = options?.seriesContext;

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

    const prompt = `你是一个专业的剧本分析师。请分析以下故事内容，提取所有登场角色的详细信息。
  
  故事内容：
  ${storyText}

  ${seriesContextSection}

  请以 JSON 格式输出，格式如下：
  {
    "characters": [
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
    ]
  }
  
  要求：
  1. 提取所有有名字或有具体描述的登场角色。
  2. 根据故事描述推断角色的性别（gender）和年龄感（ageRange）。
  3. 尝试从角色描述中提取职业（profession）和剧情定位（storyRole）。
  4. 提取角色的性格特征（personality）。
  5. 视觉描述（appearance, clothing, colors）需要尽可能详细，以便后续生成一致的角色形象。
  6. 只输出 JSON，不要其他解释。`;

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

        const parsed = parseJsonFromText(text) as { characters: AnalyzedCharacter[] };
        return parsed.characters || [];

    } catch (error) {
        const err = error as Error;
        // Retry logic for safety blocks
        if (err.message?.includes("PROHIBITED_CONTENT") || err.message?.includes("Empty response")) {
            logger.warn("[analyzeCharacters] Content blocked by safety filters. Attempting to sanitize...");

            try {
                const sanitizedText = await sanitizeContent(storyText);
                const sanitizedPrompt = prompt.replace(storyText, sanitizedText);
                const retryContents = buildContentArray(sanitizedPrompt);

                const retryResponse = await genAI.models.generateContent({
                    model: getEffectiveModel("story_parse", "text"),
                    contents: retryContents,
                    config: {
                        responseMimeType: "application/json",
                        safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
                    },
                });

                const retryText = retryResponse.text || "";
                if (!retryText.trim()) {
                    throw new Error("Empty response after sanitization");
                }

                const parsedRetry = parseJsonFromText(retryText) as { characters: AnalyzedCharacter[] };
                return parsedRetry.characters || [];
            } catch (sanitizeError) {
                logger.error("[analyzeCharacters] Sanitization failed or retry failed:", sanitizeError as Error);
                throw error;
            }
        }
        throw error;
    }
}
