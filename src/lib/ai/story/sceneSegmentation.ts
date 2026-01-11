import { buildContentArray } from "../../geminiConfig";
import { unifiedAI as genAI } from "../unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { logger } from "@/lib/logger";
import { parseJsonFromText } from "../jsonUtils";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "../safetySettings";
import { sanitizeContent } from "../contentSanitizer";
import type { AnalyzedCharacter, AnalyzedScene } from "./types";
import { getRepresentationTypeLabel, type RepresentationType } from "@/lib/style/profiles";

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
}

export async function splitScenes(
    storyText: string,
    options?: SplitScenesOptions
): Promise<AnalyzedScene[]> {
    const characters = options?.characters || [];
    const representationLabel = options?.representationType
        ? getRepresentationTypeLabel(options.representationType)
        : "通用";

    // Build character context string
    let characterContext = "";
    if (characters.length > 0) {
        const charList = characters.map(c => `- ${c.name}: ${c.description}`).join('\n');
        characterContext = `
    **【已知角色列表】**：
    ${charList}
    
    **重要**：请在拆分场景时，参考上述角色列表，确保场景描述中出现的人物名字与列表中保持一致。不要随意创造新名字。`;
    }

    const prompt = `你是一个专业的影视编剧。请分析以下故事内容，将其拆分为一系列独立的场景（Scenes）。
  
  故事内容：
  ${storyText}

  表现类型：${representationLabel}
  ${characterContext}

  请以 JSON 格式输出，格式如下：
  {
    "scenes": [
      {
        "name": "场景名称（简短有意义的标题，如：初遇、决战时刻）",
        "description": "场景视觉描述（包含时间、地点、环境细节，以及该场景内发生的主要情节梗概）",
        "mood": "场景氛围（如：温馨、紧张、悲伤）",
        "setting": "场景地点（如：咖啡馆、废弃工厂、外太空）",
        "sceneReason": "该场景在叙事中的作用（推进/转折/铺垫等）",
        "evidenceRefs": [
           { "id": "E1", "content": "对应的原文片段（用以证明该场景的内容）" }
        ]
      }
    ]
  }
  
  要求：
  1. **结构拆分**：根据时间、地点或主要情节的转换来划分场景。
  2. **描述准确**：场景描述应概括该场景发生的核心事件和视觉环境。
  3. **角色一致性**：使用【已知角色列表】中的名字。
  4. **不要生成分镜（Panels）**，只关注场景层面的结构。
  5. 只输出 JSON，不要其他解释。`;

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

        const parsed = parseJsonFromText(text) as { scenes: AnalyzedScene[] };
        return parsed.scenes || [];

    } catch (error) {
        const err = error as Error;
        if (err.message?.includes("PROHIBITED_CONTENT") || err.message?.includes("Empty response")) {
            logger.warn("[splitScenes] Content blocked. Attempting to sanitize...");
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
                if (!retryText.trim()) throw new Error("Empty response after sanitization");

                const parsedRetry = parseJsonFromText(retryText) as { scenes: AnalyzedScene[] };
                return parsedRetry.scenes || [];
            } catch (sanitizeError) {
                logger.error("[splitScenes] Sanitization failed:", sanitizeError as Error);
                throw error;
            }
        }
        throw error;
    }
}
