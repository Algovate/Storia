import {
  genAI,
  MODEL_CONFIG,
} from "../geminiConfig";

type NarrationPreference = "auto" | "low" | "none";

function buildNarrationInstruction(preference: NarrationPreference): string {
  if (preference === "none") {
    return "旁白控制：不生成 narration 字段，全部用 dialogue 推进剧情。";
  }
  if (preference === "low") {
    return "旁白控制：尽量少用 narration，旁白分镜不超过总数的 20%，优先用 dialogue。";
  }
  return "旁白控制：保持对话与旁白平衡，按剧情需要分配。";
}

export async function parseStory(
  storyText: string,
  options?: { narrationPreference?: NarrationPreference }
) {
  const narrationPreference = options?.narrationPreference || "auto";
  const narrationInstruction = buildNarrationInstruction(narrationPreference);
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
        "name": "场景名称（简短有意义的标题，如：初遇、决战时刻、真相大白）",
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
            "narration": "旁白文本（可选，如果是旁白场景）",
            "videoDuration": "视频时长（秒，数字，根据节奏推断：slow=8, normal=5, fast=3, dramatic=6, pause=2）",
            "transitionType": "转场类型（cut/fade/dissolve，根据叙事推断：默认cut，场景/情绪变化用fade，回忆/闪回用dissolve）",
            "cameraMotion": "镜头运动（static/zoom_in/zoom_out/pan_left/pan_right/shake，根据动作推断：默认static，强调用zoom_in，追逐用pan，混乱用shake）"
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
  9. **重要**：生成 dialogue 时，必须包含说话角色的名字，格式为 "角色名：台词內容"（例如："李雷：你好啊！"）。这对于后续的语音生成至关重要。
  9.1 ${narrationInstruction}
  10. 为每个分镜标注节奏（rhythmTag）：
     - slow: 情感沉淀、回忆、独白场景（推荐时长 7-10 秒）
     - normal: 标准叙事、对话场景（推荐时长 4-6 秒）
     - fast: 动作、追逐、紧张场景（推荐时长 2-3 秒）
     - dramatic: 高潮、转折、揭示场景（推荐时长 5-8 秒）
     - pause: 反应、过渡、静止画面（推荐时长 1-2 秒）
  11. 为有戏剧效果的分镜标注机位角度（cameraAngle）：
      - high-angle（俯视）：角色弱小、被压迫
      - low-angle（仰视）：角色强大、威严
      - dutch（倾斜）：紧张、不安、追逐
      - bird-eye（鸟瞰）：全局俯视、战场概览
      - eye-level（默认）：标准平视
  12. 为每个分镜推断视频时长（videoDuration），基于 rhythmTag：slow=8秒, normal=5秒, fast=3秒, dramatic=6秒, pause=2秒
  13. 为每个分镜推断转场类型（transitionType）：
      - cut（默认）：快节奏、动作连续
      - fade：情绪转换、场景柔和切换
      - dissolve：回忆、闪回、时间流逝
  14. 为每个分镜推断镜头运动（cameraMotion）：
      - static（默认）：静态镜头
      - zoom_in：聚焦、情感强调
      - zoom_out：展示全景、揭示
      - pan_left/pan_right：跟随动作、扫视场景
      - shake：混乱、战斗、紧张
  15. 只输出 JSON，不要其他解释`;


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
