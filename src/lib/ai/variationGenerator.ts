import { buildContentArray } from "../geminiConfig";
import { unifiedAI as genAI } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";

export interface VariationSuggestion {
    title: string;
    description: string;
    technique: string; // e.g., "Perspective Flip", "Raise Stakes"
}

export async function generateVariations(
    elementType: string,
    description: string,
    existingCount: number
): Promise<VariationSuggestion[]> {
    const prompt = `你是一个专业的创意写作顾问。用户正在编写一个系列故事，其中有一个情节元素被多次使用，需要你提供变奏建议，以避免重复感。
    
    元素类型：${elementType}
    当前描述：${description}
    已使用次数：${existingCount}

    请提供 3 个具体的变奏建议，运用不同的叙事技巧（如：视角转换、语气反转、结果改变、代价升级、时空错位等）。
    
    请以 JSON 格式输出，格式如下：
    [
      {
        "title": "变奏标题",
        "technique": "使用的技巧（如：视角反转）",
        "description": "具体的变奏描述，说明如果是这个变奏，情节会变成什么样"
      }
    ]

    只输出 JSON，不要其他解释。`;

    const parts = buildContentArray(prompt);
    const contents = [{ parts }];

    try {
        const response = await genAI.models.generateContent({
            model: getEffectiveModel("story_generation", "text"), // Using story generation model for creativity
            contents,
            config: {
                responseMimeType: "application/json",
            },
        });

        const text = response.text || "";
        if (!text.trim()) {
            throw new Error("Empty response from AI");
        }

        return JSON.parse(text);
    } catch (error) {
        console.error("Failed to generate variations:", error);
        // Fallback to static suggestions if AI fails
        return [
            {
                title: "后果升级",
                technique: "Raise Stakes",
                description: "让这个元素或事件造成比前几次更严重的后果，迫使角色做出更极端的反应。"
            },
            {
                title: "视角转换",
                technique: "Perspective Flip",
                description: "从对立面或旁观者的角度来呈现这个元素，展示其未被注意的一面。"
            },
            {
                title: "预期违背",
                technique: "Subvert Expectation",
                description: "建立观众对这个元素的熟悉感，但在关键时刻打破惯例，走向截然不同的结果。"
            }
        ];
    }
}
