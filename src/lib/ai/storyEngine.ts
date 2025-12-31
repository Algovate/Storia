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
  options?: {
    narrationPreference?: NarrationPreference;
    targetDuration?: number; // Target video duration in seconds
  }
) {
  const narrationPreference = options?.narrationPreference || "auto";
  const narrationInstruction = buildNarrationInstruction(narrationPreference);
  const targetDuration = options?.targetDuration || 180; // Default 3 minutes

  // Build duration planning instruction based on target
  const durationInstruction = buildDurationInstruction(targetDuration);

  const prompt = `你是一个专业的漫画编剧和视频导演。请将以下故事解析为场景和分镜，目标是制作一个约 ${targetDuration} 秒（${Math.round(targetDuration / 60)} 分钟）的视频。
  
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
            "action": "动作描述（详细描写，包含动作的起始、过程和结束状态）",
            "emotion": "角色情绪",
            "cameraType": "景别（close-up/medium-close/medium/medium-wide/wide）",
            "cameraAngle": "机位角度（eye-level/high-angle/low-angle/dutch/bird-eye，可选，默认eye-level）",
            "rhythmTag": "节奏标签（slow/normal/fast/dramatic/pause）",
            "dialogue": "角色台词（可选，如果是角色对话）",
            "narration": "旁白文本（可选，如果是旁白场景）",
            "videoDuration": "视频时长（秒，数字，范围 2-120 秒）",
            "transitionType": "转场类型（cut/fade/dissolve，根据叙事推断：默认cut，场景/情绪变化用fade，回忆/闪回用dissolve）",
            "cameraMotion": "镜头运动（static/zoom_in/zoom_out/pan_left/pan_right/shake，根据动作推断：默认static，强调用zoom_in，追逐用pan，混乱用shake）",
            "useEndFrame": "是否需要首尾帧控制（true/false，可选，仅用于时长超过30秒的动作分镜）"
          }
        ]
      }
    ]
  }
  
  **视频时长规划要求**：
  ${durationInstruction}

  **分镜设计要求**：
  1. 根据目标总时长合理规划分镜数量和每镜时长
  2. 每个分镜时长范围：2-120 秒
  3. 保持叙事连贯性
  4. 识别主要角色（isMain: true）
  5. 根据故事描述推断角色的性别（gender）和年龄感（ageRange）
  6. 尝试从角色描述中提取职业（profession）和剧情定位（storyRole）
  7. 提取角色的性格特征（personality）
  8. 区分对话和旁白：dialogue 和 narration 互斥
  9. **重要**：生成 dialogue 时，必须包含说话角色的名字，格式为 "角色名：台词內容"
  9.1 ${narrationInstruction}
  
  **节奏与时长对应**：
  ${buildRhythmDurationGuide(targetDuration)}
  
  **长分镜技巧（30-120秒分镜）**：
  - 适合：情感独白、环境空镜、回忆蒙太奇、缓慢推进的悬疑场景
  - 动作较多时：设置 useEndFrame=true，利用首尾帧控制动作延续
  - 详细描写动作的起始状态和结束状态，帮助 AI 生成连贯的视频
  
  **内容不足时的智能补充**：
  如果故事内容较简短，可以适当补充：
  - 环境描写镜头（空镜）
  - 角色内心独白
  - 过渡场景
  - 角色反应镜头
  
  11. 为有戏剧效果的分镜标注机位角度（cameraAngle）：
      - high-angle（俯视）：角色弱小、被压迫
      - low-angle（仰视）：角色强大、威严
      - dutch（倾斜）：紧张、不安、追逐
      - bird-eye（鸟瞰）：全局俯视、战场概览
      - eye-level（默认）：标准平视
  12. 为每个分镜推断转场类型（transitionType）：
      - cut（默认）：快节奏、动作连续
      - fade：情绪转换、场景柔和切换
      - dissolve：回忆、闪回、时间流逝
  13. 为每个分镜推断镜头运动（cameraMotion）：
      - static（默认）：静态镜头
      - zoom_in：聚焦、情感强调
      - zoom_out：展示全景、揭示
      - pan_left/pan_right：跟随动作、扫视场景
      - shake：混乱、战斗、紧张
  14. 只输出 JSON，不要其他解释`;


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

// Build duration planning instruction based on target duration
function buildDurationInstruction(targetDuration: number): string {
  const minutes = Math.round(targetDuration / 60);

  if (targetDuration <= 60) {
    // Short video: 30-60 seconds
    return `目标时长：${targetDuration} 秒（短视频）
    - 建议分镜数量：3-6 格
    - 每镜平均时长：10-15 秒
    - 节奏偏快，突出核心情节
    - 总时长应接近 ${targetDuration} 秒`;
  } else if (targetDuration <= 180) {
    // Standard: 1-3 minutes
    return `目标时长：${targetDuration} 秒（约 ${minutes} 分钟，标准短片）
    - 建议分镜数量：8-15 格
    - 每镜平均时长：15-25 秒
    - 可以有节奏变化，快慢结合
    - 允许适当的情感铺垫
    - 总时长应接近 ${targetDuration} 秒`;
  } else {
    // Long: 3-10 minutes
    return `目标时长：${targetDuration} 秒（约 ${minutes} 分钟，完整短片）
    - 建议分镜数量：12-25 格
    - 每镜平均时长：20-40 秒
    - 可以使用长分镜（30-90秒）展现环境和情感
    - 充分利用慢节奏镜头营造氛围
    - 动作场景可考虑首尾帧控制
    - 总时长应接近 ${targetDuration} 秒`;
  }
}

// Build rhythm-to-duration guide based on target
function buildRhythmDurationGuide(targetDuration: number): string {
  const scale = Math.max(1, targetDuration / 180); // Scale based on 3-minute baseline

  const slowBase = Math.min(90, Math.round(20 * scale));
  const normalBase = Math.min(60, Math.round(12 * scale));
  const fastBase = Math.min(15, Math.round(5 * scale));
  const dramaticBase = Math.min(45, Math.round(15 * scale));
  const pauseBase = Math.min(20, Math.round(5 * scale));

  return `- slow（情感沉淀、回忆、独白）：${slowBase - 10}-${slowBase + 10} 秒
- normal（标准叙事、对话）：${normalBase - 5}-${normalBase + 5} 秒
- fast（动作、追逐、紧张）：${fastBase - 2}-${fastBase + 3} 秒
- dramatic（高潮、转折、揭示）：${dramaticBase - 5}-${dramaticBase + 10} 秒
- pause（反应、过渡、静止）：${pauseBase - 2}-${pauseBase} 秒`;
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
