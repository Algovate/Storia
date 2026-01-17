import { buildContentArray } from "./config";
import { unifiedAI as genAI } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { getTemplate, buildPrompt } from "./story/templateUtils";

export interface ExtractedCharacter {
    name: string;
    description: string;
    appearance: string;
    clothing: string;
    colors: string;
    gender: string | null;
    ageRange: string | null;
    profession: string | null;
    storyRole: string | null;
    personality: string | null;
}

/**
 * Analyze a specific character by name from story text using AI.
 * Extracts detailed character information for creating/updating a character.
 */
export async function analyzeCharacter(
    storyText: string,
    characterName: string
): Promise<ExtractedCharacter> {
    const template = await getTemplate('analyzeCharacter');
    const prompt = buildPrompt(template, {
        characterName: characterName,
        storyText: storyText
    });

    const parts = buildContentArray(prompt);
    const contents = [{ parts }];
    const response = await genAI.models.generateContent({
        model: getEffectiveModel("story_parse", "text"),
        contents,
        config: { responseMimeType: "application/json" },
    });

    const text = response.text || "";
    if (!text.trim()) {
        // Return defaults if AI fails
        return {
            name: characterName,
            description: "",
            appearance: "",
            clothing: "",
            colors: "",
            gender: null,
            ageRange: null,
            profession: null,
            storyRole: "supporting",
            personality: null,
        };
    }

    const parsed = JSON.parse(text);
    return {
        name: parsed.name || characterName,
        description: parsed.description || "",
        appearance: parsed.appearance || "",
        clothing: parsed.clothing || "",
        colors: Array.isArray(parsed.colors) ? parsed.colors.join(", ") : (parsed.colors || ""),
        gender: parsed.gender || null,
        ageRange: parsed.ageRange || null,
        profession: parsed.profession || null,
        storyRole: parsed.storyRole || "supporting",
        personality: parsed.personality || null,
    };
}
