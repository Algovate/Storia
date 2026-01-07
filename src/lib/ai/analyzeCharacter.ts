import { buildContentArray } from "../geminiConfig";
import { unifiedAI as genAI } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";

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
    const prompt = `你是专业的角色分析师。请从以下故事文本中提取角色「${characterName}」的详细信息。

故事文本：
${storyText}

请以 JSON 格式输出角色信息：
{
  "name": "${characterName}",
  "description": "角色简介（1-2句话概括角色身份和作用）",
  "appearance": "外貌描述（发型、眼睛、脸型、肤色等，从故事中提取或合理推断）",
  "clothing": "服装描述（常见穿着、风格，从故事中提取或合理推断）",
  "colors": "主要颜色（如：黑色头发，棕色眼睛，蓝色衣服）",
  "gender": "性别（male/female/other，从描述推断）",
  "ageRange": "年龄感（child/teen/adult/elder，从描述推断）",
  "profession": "职业（如：teacher, warrior, student, merchant，从描述推断，可为 null）",
  "storyRole": "剧情定位（protagonist/mentor/antagonist/guardian/companion/supporting，从剧情推断）",
  "personality": "性格特征（如：温柔、勇敢、内向，从描述中提取）"
}

要求：
1. 只分析名为「${characterName}」的角色
2. 如果故事中没有明确描述，请根据角色行为和对话合理推断
3. 如果故事中完全没有提及该角色，返回基本默认值
4. 只输出 JSON，不要其他解释`;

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
