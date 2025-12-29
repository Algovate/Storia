import {
    genAI,
    MODEL_CONFIG,
} from "../geminiConfig";

export async function parseStory(storyText: string) {
    const prompt = `你是一个专业的漫画编剧。请将以下故事解析为场景和分镜。
  
  故事内容：
  ${storyText}
  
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
        "profession": "职业（可选，如：teacher, warrior, mage, doctor, merchant等，从描述中推断）",
        "storyRole": "剧情定位（可选，如：protagonist, mentor, antagonist, guardian, companion等，从描述和剧情推断）",
        "personality": "性格特征（可选，从描述中提取）"
      }
    ],
    "scenes": [
      {
        "description": "场景描述",
        "mood": "场景氛围（如：温馨、紧张、悲伤）",
        "setting": "场景地点",
        "panels": [
          {
            "action": "动作描述",
            "emotion": "角色情绪",
            "cameraType": "景别（close-up/medium-close/medium/medium-wide/wide）",
            "cameraAngle": "机位角度（eye-level/high-angle/low-angle/dutch/bird-eye，可选，默认eye-level）",
            "rhythmTag": "节奏标签（slow/normal/fast/dramatic/pause）",
            "dialogue": "角色台词（可选，如果是角色对话）",
            "narration": "旁白文本（可选，如果是旁白场景）"
          }
        ]
      }
    ]
  }
  
  要求：
  1. 每个场景 2-5 个分镜
  2. 总分镜数控制在 10-20 格
  3. 保持叙事连贯性
  4. 识别主要角色（isMain: true）
  5. 根据故事描述推断角色的性别（gender）和年龄感（ageRange）
  6. 尝试从角色描述中提取职业（profession）和剧情定位（storyRole），用于声音特征生成
  7. 提取角色的性格特征（personality），用于声音个性化
  8. 区分对话和旁白：如果分镜是角色对话，使用 dialogue 字段；如果是旁白/叙述性文字，使用 narration 字段。dialogue 和 narration 互斥，一个分镜只能有其中一个
  9. 为每个分镜标注节奏（rhythmTag）：
     - slow: 情感沉淀、回忆、独白场景（推荐时长 7-10 秒）
     - normal: 标准叙事、对话场景（推荐时长 4-6 秒）
     - fast: 动作、追逐、紧张场景（推荐时长 2-3 秒）
     - dramatic: 高潮、转折、揭示场景（推荐时长 5-8 秒）
     - pause: 反应、过渡、静止画面（推荐时长 1-2 秒）
  10. 为有戏剧效果的分镜标注机位角度（cameraAngle）：
      - high-angle（俯视）：角色弱小、被压迫
      - low-angle（仰视）：角色强大、威严
      - dutch（倾斜）：紧张、不安、追逐
      - bird-eye（鸟瞰）：全局俯视、战场概览
      - eye-level（默认）：标准平视
  11. 只输出 JSON，不要其他解释`;

    const response = await genAI.models.generateContent({
        model: MODEL_CONFIG.storyParse,
        contents: prompt,
        config: { responseMimeType: "application/json" },
    });

    const text = response.text || "";
    if (!text.trim()) {
        throw new Error("Failed to parse story: Empty response");
    }

    return JSON.parse(text);
}

export async function generateStory(prompt: string): Promise<string> {
    const systemPrompt = `你是一个专业的创意写作助手。请根据用户的简单想法，创作一个引人入胜的短篇故事。
    
  用户想法：${prompt}
  
  要求：
  1. 故事结构完整（起承转合）。
  2. 描写生动，富有画面感（适合改编漫画）。
  3. 篇幅适中（500-1000字）。
  4. 包含生动的对话和具体的动作描写。
  5. 直接输出故事内容，不要标题，不要其他解释。`;

    const response = await genAI.models.generateContent({
        model: MODEL_CONFIG.storyGeneration,
        contents: systemPrompt,
    });

    const text = response.text || "";
    if (!text.trim()) {
        throw new Error("Failed to generate story: Empty response");
    }

    return text.trim();
}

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

    const response = await genAI.models.generateContent({
        model: MODEL_CONFIG.storyImprovement,
        contents: systemPrompt,
    });

    const text = response.text || "";
    if (!text.trim()) {
        throw new Error("Failed to improve story: Empty response");
    }

    return text.trim();
}

