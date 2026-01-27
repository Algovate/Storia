/**
 * Story Generation and Parsing Functions
 * Extracted from gemini.ts for better modularity
 */

import { buildContentArray } from "./config";
import { unifiedAI as genAI } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";

// ============================================================================
// Story Parsing
// ============================================================================

/**
 * Parse a story into scenes and panels with character, camera, rhythm information
 */
export async function parseStory(storyText: string) {
    const prompt = `你是一个专业的视觉分镜编剧。请将以下故事解析为场景和分镜。

故事内容：
${storyText}

请以 JSON 格式输出，格式如下：
{
  "characters": [
    {
      "name": "角色名字",
      "appearance": "外貌描述（五官、体型、发色等）",
      "clothing": "服装描述",
      "colors": "配色方案",
      "personality": "性格特点",
      "gender": "male 或 female"
    }
  ],
  "scenes": [
    {
      "description": "场景描述",
      "mood": "氛围",
      "setting": "具体环境描述（例如：昏暗的小巷、明亮的教室、未来感的城市街头等）",
      "panels": [
        {
          "action": "这个分镜具体描述",
          "emotion": "neutral（平静） | happy（开心） | sad（难过） | angry（生气） | surprised（惊讶） | scared（害怕） | determined（坚定） | calm（冷静） | anxious（焦虑） | confused（困惑）",
          "cameraType": "close-up（特写：面部表情、关键物品等细节） | medium（中景：上半身或膝盖以上，适合对话） | wide（远景：展示全身、人物与环境关系）",
          "cameraAngle": "eye-level（平视：标准视角） | high-angle（俯视：使角色显得弱小） | low-angle（仰视：使角色显得强大） | dutch（倾斜：不安/紧张感） | bird-eye（鸟瞰：全局俯视） | worm-eye（虫视：极低角度戏剧效果）",
          "rhythmTag": "slow（慢节奏：情感沉淀、独白、回忆） | normal（标准节奏：日常叙事、对话） | fast（快节奏：动作、追逐、紧张） | dramatic（戏剧节奏：高潮、转折、揭示） | pause（停顿：留白、反应、过渡）",
          "dialogue": "如果有对话，写在这里"
        }
      ]
    }
  ]
}

注意：
1. 每个场景可以有多个分镜
2. 角色信息提取要详细，包括外貌、服装、配色
3. 每个分镜需要明确标注：动作、情感、镜头类型
4. 对话需要是角色说的具体话语
5. 只输出 JSON，不要其他解释`;

    const parts = buildContentArray(prompt);
    const contents = [{ parts }];
    const response = await genAI.models.generateContent({
        model: getEffectiveModel("story_parse", "text"),
        contents,
        config: {
            responseMimeType: "application/json",
        },
    });

    const text = response.text || "";

    if (!text.trim()) {
        throw new Error("Failed to parse story: Empty response");
    }

    try {
        return JSON.parse(text);
    } catch {
        throw new Error(`Failed to parse JSON response: ${text.substring(0, 200)}`);
    }
}

// ============================================================================
// Story Generation & Improvement
// ============================================================================

import { buildEnhancedPrompt } from "@/lib/story/templates.server";

export interface StoryGenerationOptions {
    genre?: string;
    length?: string;
    representationType?: string;
}

/**
 * Generate a new story from a simple prompt with optional genre/length settings
 */
export async function generateStory(
    prompt: string,
    options?: StoryGenerationOptions
): Promise<string> {
    const { systemPrompt } = await buildEnhancedPrompt(prompt, options);

    const parts = buildContentArray(systemPrompt);
    const contents = [{ parts }];
    const response = await genAI.models.generateContent({
        model: getEffectiveModel("story_generation", "text"),
        contents,
    });

    const text = response.text || "";
    if (!text.trim()) {
        throw new Error("Failed to generate story: Empty response");
    }

    return text.trim();
}


/**
 * Improve an existing story based on instruction
 */
export async function improveStory(
    currentText: string,
    instruction: string
): Promise<string> {
    const systemPrompt = `你是一个专业的剧本润色师。请根据用户的指令，优化以下故事文本。

原始故事：
${currentText}

优化指令：${instruction}

要求：
1. 严格遵循用户的优化指令。
2. 保持原故事的核心情节不变（除非指令要求修改）。
3. 增强语言感染力和画面感。
4. 直接输出优化后的故事内容，不要其他解释。`;

    const parts = buildContentArray(systemPrompt);
    const contents = [{ parts }];
    const response = await genAI.models.generateContent({
        model: getEffectiveModel("story_improvement", "text"),
        contents,
    });

    const text = response.text || "";
    if (!text.trim()) {
        throw new Error("Failed to improve story: Empty response");
    }

    return text.trim();
}
