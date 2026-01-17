import { buildContentArray } from "./config";
import { unifiedAI as genAI } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { getTemplate, buildPrompt } from "./story/templateUtils";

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
    const template = await getTemplate('variationGenerator');
    const prompt = buildPrompt(template, {
        elementType: elementType,
        description: description,
        existingCount: existingCount.toString()
    });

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
