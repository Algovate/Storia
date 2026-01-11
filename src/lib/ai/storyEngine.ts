import {
  buildContentArray,
} from "../geminiConfig";
import { unifiedAI as genAI } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { sanitizeContent } from "./contentSanitizer";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "./safetySettings";
import { parseJsonFromText } from "./jsonUtils";
import { getRepresentationTypeLabel, type RepresentationType } from "@/lib/style/profiles";
import type { ScriptBeat, ScriptDetailLevel } from "@/types/script";
import { logger } from "@/lib/logger"; // Import logger

const MAX_SCRIPT_PROMPT_LENGTH = 1600;
const MAX_BEATS_IN_PROMPT = 6;

function buildScriptTextForPrompt(scriptText: string) {
  if (scriptText.length <= MAX_SCRIPT_PROMPT_LENGTH) {
    return scriptText;
  }
  return `${scriptText.slice(0, MAX_SCRIPT_PROMPT_LENGTH)}...（以下略）`;
}

function buildScriptBeatSummary(beats: ScriptBeat[]) {
  if (!beats.length) {
    return "";
  }
  const limitedBeats = beats.slice(0, MAX_BEATS_IN_PROMPT);
  const beatLines = limitedBeats
    .map((beat) => {
      const title = beat.title || beat.summary || beat.id;
      const summary = beat.summary || title;
      const emotion = beat.emotion ? ` [情绪：${beat.emotion}]` : "";
      const camera = beat.cameraHint ? ` [镜头：${beat.cameraHint}]` : "";
      const reference = beat.reference ? `；引用：${beat.reference}` : "";
      return `- ${beat.id}: ${title}（${summary}）${emotion}${camera}${reference}`;
    })
    .join("\n");
  if (beats.length > MAX_BEATS_IN_PROMPT) {
    return `${beatLines}\n- ...共 ${beats.length} 个 beats，仅列出前 ${MAX_BEATS_IN_PROMPT} 条，用于 prompt 参考`;
  }
  return beatLines;
}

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

type PanelCountRange = { min: number; max: number };

function getPanelCountRange(targetDuration: number): PanelCountRange {
  if (targetDuration <= 60) {
    return { min: 4, max: 8 };
  }
  if (targetDuration <= 180) {
    return { min: 8, max: 15 };
  }
  if (targetDuration <= 300) {
    return { min: 12, max: 20 };
  }
  return { min: 15, max: 30 };
}

function resolvePanelCountRange(
  targetDuration: number,
  override?: PanelCountRange
): PanelCountRange {
  return override || getPanelCountRange(targetDuration);
}

export interface SeriesContextCharacter {
  name: string;
  description: string | null;
  appearance: string;
}

export interface SeriesContextLocation {
  name: string;
  description: string | null;
  setting: string | null;
}

export interface SeriesContext {
  characters: SeriesContextCharacter[];
  locations: SeriesContextLocation[];
}

export async function parseStory(
  storyText: string,
  options?: {
    narrationPreference?: NarrationPreference;
    targetDuration?: number; // Target video duration in seconds
    panelCountRange?: PanelCountRange; // Override panel count range
    representationType?: RepresentationType;
    seriesContext?: SeriesContext; // Series assets for context-aware parsing
    scriptText?: string;
    scriptBeats?: ScriptBeat[];
    scriptDetailLevel?: ScriptDetailLevel;
  }
) {
  const narrationPreference = options?.narrationPreference || "auto";
  const narrationInstruction = buildNarrationInstruction(narrationPreference);
  const targetDuration = options?.targetDuration || 180; // Default 3 minutes
  const representationLabel = options?.representationType
    ? getRepresentationTypeLabel(options.representationType)
    : "通用";
  const seriesContext = options?.seriesContext;
  const rawScriptText = options?.scriptText?.trim();
  const scriptBeats = options?.scriptBeats;
  const scriptDetailLevel = options?.scriptDetailLevel;
  const scriptLevelLine = scriptDetailLevel ? `剧本细节等级：${scriptDetailLevel}` : "";

  // Build script reference section with detail-level-aware guidance
  let scriptReferenceSection = "";
  const scriptTextPreview = rawScriptText ? buildScriptTextForPrompt(rawScriptText) : "";
  const beatSummary = scriptBeats && scriptBeats.length > 0 ? buildScriptBeatSummary(scriptBeats) : "";

  // Detail level weights and guidance
  const detailWeights: Record<ScriptDetailLevel, { beatInfluence: number; textWeight: string; detail: string }> = {
    low: { beatInfluence: 0.3, textWeight: '参考', detail: '简要' },
    medium: { beatInfluence: 0.6, textWeight: '重点', detail: '详细' },
    high: { beatInfluence: 0.9, textWeight: '严格遵循', detail: '极详细' }
  };

  const weight = scriptDetailLevel ? detailWeights[scriptDetailLevel] : detailWeights.medium;

  if (scriptTextPreview || beatSummary) {
    if (scriptTextPreview) {
      scriptReferenceSection += `附带剧本内容：\n${scriptTextPreview}\n`;
    }
    if (beatSummary) {
      scriptReferenceSection += `剧本 beats（可用于 evidenceRefs）：\n${beatSummary}\n`;
    }
  }

  if (scriptReferenceSection) {
    scriptReferenceSection = `\n${scriptLevelLine ? `${scriptLevelLine}\n` : ""}【剧本指导强度：${weight.textWeight}】\n${scriptReferenceSection}\n`;
    scriptReferenceSection += `使用说明：
- 剧本 beats 的影响权重：${(weight.beatInfluence * 100).toFixed(0)}%
- ${scriptDetailLevel === 'high' ? '必须严格遵循每个 beat 的 cameraHint 和构图建议' : scriptDetailLevel === 'low' ? '可以参考 beats，但允许灵活调整和简化' : '应该重点参考 beats，在保持故事原意的前提下丰富视觉效果'}
- ${scriptDetailLevel === 'high' ? '每个场景至少对应 1-2 个 beats，确保节奏细分和镜头细节完整' : '场景可以跨多个 beats，保持叙事流畅'}
- 以该剧本丰富画面描述，但不得违背原始故事
- 在 evidenceRefs 中引用 beat id（例如 E-beat-01）并贴上 beat.reference 内容\n`;
  } else if (scriptLevelLine) {
    scriptReferenceSection = `\n${scriptLevelLine}\n`;
  }

  // Build panel count guidance based on target duration (or override)
  const panelCountRange = resolvePanelCountRange(targetDuration, options?.panelCountRange);
  const panelGuidance = buildPanelCountGuidance(
    targetDuration,
    panelCountRange,
    !!options?.panelCountRange
  );

  // Build series context section if available
  let seriesContextSection = "";
  if (seriesContext && (seriesContext.characters.length > 0 || seriesContext.locations.length > 0)) {
    const charList = seriesContext.characters.map(c =>
      `- **${c.name}**: ${c.description || c.appearance}`
    ).join('\n');
    const locList = seriesContext.locations.map(l =>
      `- **${l.name}**: ${l.setting || l.description || '未描述'}`
    ).join('\n');

    seriesContextSection = `
  **【系列资产库】** 本剧集属于一个系列，以下是系列已有的角色和场景：
  
  ${charList ? `**系列角色：**\n${charList}` : ''}
  ${locList ? `**系列场景：**\n${locList}` : ''}
  
  **【重要规则】**：
  - **系列资产优先匹配**：请仔细比对故事角色与【系列资产库】。如果故事角色与系列角色匹配（包括名字相同、名字相似、简称、绰号，或根据描述明显是同一人），**必须**在 characters 数组中设置 \`seriesCharacterRef\` 为对应的**完整系列角色名**。
      - 例如：如果系列角色是 "Li Meng"，故事中出现 "Officer Li" 或 "Meng"，且描述相符，请设置 \`seriesCharacterRef: "Li Meng"\`。
  - **场景匹配**：如果场景与系列场景匹配，必须在 scenes 数组中设置 \`seriesLocationRef\` 为对应的系列场景名。
  - 只有确认完全无关的新角色/新场景，才无需设置 ref 字段。
  `;
  }

  const prompt = `你是一个专业的视觉分镜编剧。请将以下故事解析为场景和分镜。
  
  故事内容：
  ${storyText}

  表现类型：${representationLabel}
  ${seriesContextSection}
  ${scriptReferenceSection}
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
    ],
    "scenes": [
      {
        "name": "场景名称（简短有意义的标题，如：初遇、决战时刻、真相大白）",
        "description": "场景描述",
        "mood": "场景氛围（如：温馨、紧张、悲伤）",
        "setting": "场景地点",
        "seriesLocationRef": "系列场景名（可选，如匹配系列场景则填写）",
        "evidenceRefs": [
          {
            "id": "E1",
            "content": "男主角睁开眼睛，发现自己躺在陌生的房间里，墙壁是灰白色的，窗帘紧闭，只有微弱的光线透过缝隙照进来"
          },
          {
            "id": "E2",
            "content": "他试图坐起来，但全身疼痛让他不得不重新躺下，胸口传来撕裂般的疼痛，右手臂上缠着厚厚的绷带"
          }
        ],

        "sceneReason": "该场景在叙事中的作用（推进/转折/铺垫/收束等）",
        "panels": [
          {
            "action": "极度详细的视觉画面描述。不要只写‘两人聊天’，要写‘A神情紧张地看着B，手指不自觉地敲击桌面，B则靠在椅背上冷笑’。包含对光影、微表情、肢体语言的描写。",
            "emotion": "角色情绪",
            "cameraType": "景别（close-up/medium-close/medium/medium-wide/wide）",
            "cameraAngle": "机位角度（eye-level/high-angle/low-angle/dutch/bird-eye/worm-eye）",
            "evidenceRefs": [
              {
                "id": "E3",
                "content": "门外传来脚步声，由远及近，他屏住呼吸，紧紧盯着门把手"
              }
            ],
            "shotReason": "该分镜的叙事/视觉理由",
            "dialogue": "角色台词（可选，如果是角色对话）",
            "narration": "旁白文本（可选，如果是旁白场景）",
            "charactersOnScreen": ["角色名1", "角色名2"],

            "promptConstraints": {
              "positive": "关键词1, 关键词2",
              "negative": "关键词3, 关键词4"
            }
          }
        ]
      }
    ]
  }
  
  **分镜数量规划**：
  ${panelGuidance}
  **强约束**：总分镜数量必须在 ${panelCountRange.min}-${panelCountRange.max} 之间。
  **硬规则**：每个场景至少 1 个分镜。

  **分镜设计要求**：
  1. 保持叙事连贯性，每个分镜应有明确的视觉内容
  2. 根据故事描述推断角色的性别（gender）和年龄感（ageRange）
  3. 尝试从角色描述中提取职业（profession）和剧情定位（storyRole）
  4. 提取角色的性格特征（personality）
  5. 区分对话和旁白：dialogue 和 narration 互斥
  6. **Action 纯净性**：Action 字段只能描述画面、动作和神态。**绝对禁止**将 dialogue 或 narration 的具体文本内容抄写到 action 中。不要出现“说着‘...’”这样的描述。
  7. **重要**：生成 dialogue 时，必须包含说话角色的名字，格式为 "角色名：台词內容"
  8. ${narrationInstruction}
  8. **来源追溯**：为每个场景/分镜提供 evidenceRefs（原文片段引用），格式为对象数组：[{ "id": "E1", "content": "完整原文片段（60-80字）" }]。**关键：id 必须严格对应提供的 scriptBeats id (如 beat-01)，不要自创 E1/E2 这种编号，除非 beat 本身就是 E 开头。**
  9. **角色与画面控制**：
      - \`charactersOnScreen\`: 必须准确列出当前分镜实际出现的角色名字。
      - \`promptConstraints\`: 可选。\`positive\` 为强制包含的画面关键词（如：特写, 逆光），\`negative\` 为强制排除的元素。
  10. **系列资产绑定**：如提供了系列资产库，必须为匹配的角色/场景设置对应的 \`seriesCharacterRef\` / \`seriesLocationRef\`。
  11. 只输出 JSON，不要其他解释`;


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

    const isDev = process.env.NODE_ENV !== "production";
    if (isDev) {
      logger.debug("[parseStory] Full response object:", {
        hasResponse: !!response,
        hasCandidates: !!response.candidates,
        candidatesLength: response.candidates?.length,
        textLength: response.text?.length,
        usageMetadata: response.usageMetadata,
        promptFeedback: response.promptFeedback,
      });
    } else {
      logger.info("[parseStory] Response summary:", {
        hasResponse: !!response,
        candidatesLength: response.candidates?.length,
        usageMetadata: response.usageMetadata,
        promptFeedback: response.promptFeedback,
      });
    }

    const text = response.text || "";
    if (!text.trim()) {
      logger.error("[parseStory] Empty response from AI:", {
        model: getEffectiveModel("story_parse", "text"),
        hasResponse: !!response,
        candidatesLength: response.candidates?.length,
        firstCandidate: response.candidates?.[0],
        promptFeedback: response.promptFeedback,
      });
      throw new Error("Failed to parse story: Empty response");
    }

    const parsed = parseJsonFromText(text);
    const normalized = normalizeParsedStory(parsed, {
      narrationPreference,
      targetDuration,
      panelCountRange: options?.panelCountRange,
    });
    return normalized;

  } catch (error) {
    const err = error as Error;
    // Check if the error is due to blocked content
    if (err.message?.includes("PROHIBITED_CONTENT") || err.message?.includes("Empty response")) {
      logger.warn("[parseStory] Content blocked by safety filters. Attempting to sanitize...");

      try {
        const sanitizedText = await sanitizeContent(storyText);
        logger.info("[parseStory] Retrying with sanitized content...");

        // Re-construct the prompt with sanitized text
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

        const parsedRetry = parseJsonFromText(retryText);
        const normalizedRetry = normalizeParsedStory(parsedRetry, {
          narrationPreference,
          targetDuration,
          panelCountRange: options?.panelCountRange,
        });
        return normalizedRetry;

      } catch (sanitizeError) {
        logger.error("[parseStory] Sanitization failed or retry failed:", sanitizeError as Error);
        throw error; // Throw original error if sanitization fails
      }
    }

    logger.error("Error parsing story:", error as Error);
    throw error;
  }
}

// Build panel count guidance based on target duration
function buildPanelCountGuidance(
  targetDuration: number,
  panelCountRange: PanelCountRange,
  usesFixedRange = false
): string {
  if (usesFixedRange) {
    return `目标分镜数量：${panelCountRange.min}-${panelCountRange.max}（长条漫画）`;
  }

  const minutes = Math.round(targetDuration / 60);

  if (targetDuration <= 60) {
    return `目标视频时长约 ${targetDuration} 秒（短视频），建议 ${panelCountRange.min}-${panelCountRange.max} 个分镜`;
  } else if (targetDuration <= 180) {
    return `目标视频时长约 ${targetDuration} 秒（${minutes} 分钟），建议 ${panelCountRange.min}-${panelCountRange.max} 个分镜`;
  } else if (targetDuration <= 300) {
    return `目标视频时长约 ${targetDuration} 秒（${minutes} 分钟），建议 ${panelCountRange.min}-${panelCountRange.max} 个分镜`;
  } else {
    return `目标视频时长约 ${targetDuration} 秒（${minutes} 分钟），建议 ${panelCountRange.min}-${panelCountRange.max} 个分镜`;
  }
}

type NormalizationOptions = {
  narrationPreference: NarrationPreference;
  targetDuration: number;
  panelCountRange?: PanelCountRange;
};

function extractDialogueSpeakers(dialogue: string): string[] {
  const speakerPattern = /([^:：]+)[:：]\s*[^:：]+/g;
  const speakers = new Set<string>();
  let match: RegExpExecArray | null = speakerPattern.exec(dialogue);
  while (match !== null) {
    const name = match[1].trim();
    if (name) {
      speakers.add(name);
    }
    match = speakerPattern.exec(dialogue);
  }
  return Array.from(speakers);
}

function normalizeParsedStory(
  data: unknown,
  options: NormalizationOptions
): unknown {
  if (!data || typeof data !== "object") {
    return data;
  }

  const parsed = data as {
    characters?: Array<{ name?: string }>;
    scenes?: Array<{
      name?: string;
      panels?: Array<{
        action?: string;
        dialogue?: string;
        narration?: string;
        charactersOnScreen?: string[];
      }>;
    }>;
  };

  const characterNames = new Set(
    (parsed.characters || [])
      .map((c) => c?.name?.trim())
      .filter((name): name is string => !!name)
  );

  let panelCount = 0;
  let narrationCount = 0;

  if (Array.isArray(parsed.scenes)) {
    parsed.scenes = parsed.scenes.map((scene, index) => {
      if (!scene || typeof scene !== "object") {
        return scene;
      }

      if (!scene.name) {
        scene.name = `场景 ${index + 1}`;
      }

      if (Array.isArray(scene.panels)) {
        const normalizedPanels = [];
        for (const panel of scene.panels) {
          if (!panel || typeof panel !== "object") {
            continue;
          }

          if (panel.dialogue) {
            delete panel.narration;
          } else if (options.narrationPreference === "none") {
            delete panel.narration;
          }

          if (!panel.charactersOnScreen || panel.charactersOnScreen.length === 0) {
            if (panel.dialogue) {
              const speakers = extractDialogueSpeakers(panel.dialogue);
              if (speakers.length > 0) {
                panel.charactersOnScreen = speakers;
              }
            }
            if (
              (!panel.charactersOnScreen || panel.charactersOnScreen.length === 0) &&
              characterNames.size === 1
            ) {
              panel.charactersOnScreen = Array.from(characterNames);
            }
          }

          if (panel.narration) {
            narrationCount += 1;
          }
          panelCount += 1;

          if (panel.action) {
            normalizedPanels.push(panel);
          }
        }
        scene.panels = normalizedPanels;
      }

      return scene;
    });
  }

  const { min, max } = resolvePanelCountRange(
    options.targetDuration,
    options.panelCountRange
  );
  if (panelCount > 0 && (panelCount < min || panelCount > max)) {
    logger.warn(
      `[parseStory] Panel count (${panelCount}) outside target range ${min}-${max} for duration ${options.targetDuration}s.`
    );
  }

  if (options.narrationPreference === "low" && panelCount > 0) {
    const ratio = narrationCount / panelCount;
    if (ratio > 0.2) {
      logger.warn(
        `[parseStory] Narration ratio ${(ratio * 100).toFixed(1)}% exceeds 20% target for low narration.`
      );
    }
  }

  return parsed;
}



import { buildEnhancedPrompt } from "@/lib/story/templates";

export interface SeriesTemplateConstraints {
  structure?: string | null; // JSON string of scene structure
  requiredCharacters?: string | null; // JSON string of required character names
  forbiddenElements?: string | null; // JSON string of forbidden elements
  toneGuidance?: string | null;
}

export interface StoryGenerationOptions {
  genre?: string;
  length?: string;
  representationType?: string;
  templateConstraints?: SeriesTemplateConstraints; // Series story template constraints
}

export async function generateStory(
  prompt: string,
  options?: StoryGenerationOptions
): Promise<string> {
  const { systemPrompt } = buildEnhancedPrompt(prompt, options);

  const contents = buildContentArray(systemPrompt);

  const response = await genAI.models.generateContent({
    model: getEffectiveModel("story_generation", "text"),
    contents,
    config: {
      safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
    },
  });

  const text = response.text || "";
  if (!text.trim()) {
    logger.error("[generateStory] Empty response from AI");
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
  2. 保持原故事的核心情节不变（除非指令要求修改），但**必须**根据指令对文字进行实质性修改润色。
  3. 显著增强语言感染力和画面感，多使用细腻的感官描写。
  4. 这是一个重写任务，请输出重写后的完整故事，不要只给出修改建议或只修改局部。
  5. 直接输出优化后的故事内容，不要输出 Markdown 代码块标记（即不要使用 code block 格式包裹），不要其他解释。`;

  const contents = buildContentArray(systemPrompt);

  const response = await genAI.models.generateContent({
    model: getEffectiveModel("story_improvement", "text"),
    contents,
    config: {
      safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
    },
  });

  const text = response.text || "";
  if (!text.trim()) {
    logger.error("[improveStory] Empty response from AI");
    throw new Error("Failed to improve story: Empty response");
  }

  return text.trim();
}

/**
 * Assess action description quality
 */
export interface ActionQualityAssessment {
  score: number; // 0-1
  needsExpansion: boolean;
  reasons: string[];
}

export function assessActionQuality(action: string): ActionQualityAssessment {
  let score = 1.0;
  const reasons: string[] = [];

  if (!action || action.trim().length === 0) {
    return {
      score: 0,
      needsExpansion: true,
      reasons: ['Action 描述为空']
    };
  }

  const actionLength = action.trim().length;

  // Length check
  if (actionLength < 50) {
    score -= 0.3;
    reasons.push('描述过短（少于50字符）');
  } else if (actionLength < 100) {
    score -= 0.1;
    reasons.push('描述较短（少于100字符）');
  }

  // Visual detail check
  const visualKeywords = ['眼神', '表情', '动作', '光影', '色彩', '构图', '肢体', '微表情', '姿态', '手势'];
  const hasVisual = visualKeywords.some(k => action.includes(k));
  if (!hasVisual) {
    score -= 0.2;
    reasons.push('缺少视觉细节关键词');
  }

  // Motion description check
  const motionKeywords = ['转身', '注视', '移动', '走近', '挥手', '抬头', '低头', '点头', '摇头', '行走', '奔跑', '跳跃'];
  const hasMotion = motionKeywords.some(k => action.includes(k));
  if (!hasMotion && actionLength < 100) {
    score -= 0.2;
    reasons.push('缺少运动描述');
  }

  // Scene/atmosphere check
  const atmosphereKeywords = ['氛围', '气氛', '环境', '背景', '光线', '阴影', '色调'];
  const hasAtmosphere = atmosphereKeywords.some(k => action.includes(k));
  if (!hasAtmosphere && actionLength < 150) {
    score -= 0.1;
    reasons.push('缺少氛围描述');
  }

  // Clamp score to [0, 1]
  score = Math.max(0, Math.min(1, score));

  return {
    score,
    needsExpansion: score < 0.7,
    reasons: reasons.length > 0 ? reasons : []
  };
}

/**
 * Template-based action expansion (fallback when AI expansion fails)
 */
function expandWithTemplate(
  action: string,
  context?: {
    emotion?: string;
    dialogue?: string;
    setting?: string;
    characters?: string[];
  }
): string {
  const templates = {
    dialogue: '画面聚焦在说话角色的面部，${emotion}的表情，${action}',
    action: '角色${action}，背景保持简洁，突出主体动作',
    emotion: '通过${emotion}的肢体语言和微表情传达情绪，${action}',
    setting: '在${setting}的环境中，${action}'
  };

  // Select template based on context
  if (context?.dialogue) {
    return templates.dialogue
      .replace('${emotion}', context.emotion || '自然')
      .replace('${action}', action);
  }

  if (context?.emotion && !context.dialogue) {
    return templates.emotion
      .replace('${emotion}', context.emotion)
      .replace('${action}', action);
  }

  if (context?.setting) {
    return templates.setting
      .replace('${setting}', context.setting)
      .replace('${action}', action);
  }

  // Default: simple action template
  return templates.action.replace('${action}', action);
}

/**
 * Expand a panel's action description with visual details
 */
export async function expandPanelAction(
  currentAction: string,
  context?: {
    characters?: string[];
    dialogue?: string;
    setting?: string;
  }
): Promise<string> {
  const contextStr = context ? `
  相关上下文：
  - 场景环境：${context.setting || "未知"}
  - 登场角色：${context.characters?.join(", ") || "未知"}
  - 角色台词：${context.dialogue || "无"}
  ` : "";

  const systemPrompt = `你是一个专业的电影分镜师。请优化以下分镜描述，使其更具画面感和电影感。

  原描述：
  ${currentAction}
  ${contextStr}

  要求：
  1. 目标字数控制在 200 - 300 字之间。允许更详细的描述。
  2. 如果原描述已经很详细，请重点润色辞藻和微调细节，而不是强行加长。
  3. 增加对光影、色彩、氛围的描写。
  4. 细化角色的微表情、肢体动作和互动细节。
  5. 保持原意不变。
  6. **去重**：如果原描述中包含了对话内容，请在优化时将其剔除，只保留视觉动作描述。Action 中不应包含“说：xxx”这样的文本。
  7. 确保生成内容符合安全规范，避免使用可能触发敏感词过滤的词汇（如过度血腥、暴力、色情或敏感政治隐喻）。如果原意涉及冲突，请侧重于氛围渲染而非直白的感官刺激。
  8. 直接输出优化后的段落，不要其他解释。`;

  const contents = buildContentArray(systemPrompt);

  try {
    const response = await genAI.models.generateContent({
      model: getEffectiveModel("story_improvement", "text"),
      contents,
      config: {
        safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
      }
    });



    // Check for prompt blocking before processing candidates
    if (response.promptFeedback?.blockReason) {
      logger.warn(`[expandPanelAction] Content blocked: ${response.promptFeedback.blockReason}`);
      throw new Error(`Content blocked by safety filters (${response.promptFeedback.blockReason}). Please adjust the action description.`);
    }

    const text = response.text || "";
    if (!text.trim()) {
      logger.error("[expandPanelAction] Empty response received. Full response:", { response: JSON.stringify(response, null, 2) });
      const candidate = response.candidates?.[0];
      logger.error("[expandPanelAction] Candidate details:", {
        finishReason: candidate?.finishReason,
        safetyRatings: candidate?.safetyRatings,
        content: candidate?.content
      });
      throw new Error(`Failed to expand action: Empty response (Finish Reason: ${response.candidates?.[0]?.finishReason || 'Unknown'})`);
    }

    return text.trim();
  } catch (error) {
    const err = error as Error;
    // Retry logic for safety blocks or empty responses
    if (err.message?.includes("blocked") || err.message?.includes("Empty response") || err.message?.includes("PROHIBITED_CONTENT")) {
      logger.warn("[expandPanelAction] Content issue detected. Attempting to sanitize and retry...");

      try {
        // Sanitize the input action
        const sanitizedAction = await sanitizeContent(currentAction);
        if (sanitizedAction === currentAction) {
          logger.info("[expandPanelAction] Sanitized text is identical to original.");
        }

        // Re-build prompt with sanitized content
        const contextStr = context ? `
            相关上下文：
            - 场景环境：${context.setting || "未知"}
            - 登场角色：${context.characters?.join(", ") || "未知"}
            - 角色台词：${context.dialogue || "无"}
            ` : "";

        const retryPrompt = `你是一个专业的电影分镜师。请优化以下分镜描述，使其更具画面感和电影感。
          
            原描述：
            ${sanitizedAction}
            ${contextStr}
          
            要求：
            1. 目标字数控制在 200 - 300 字之间。允许更详细的描述。
            2. 如果原描述已经很详细，请重点润色辞藻和微调细节，而不是强行加长。
            3. 增加对光影、色彩、氛围的描写。
            4. 细化角色的微表情、肢体动作和互动细节。
            5. 保持原意不变。
            6. 确保生成内容符合安全规范，避免使用可能触发敏感词过滤的词汇（如过度血腥、暴力、色情或敏感政治隐喻）。如果原意涉及冲突，请侧重于氛围渲染而非直白的感官刺激。
            7. 直接输出优化后的段落，不要其他解释。`;

        const retryContents = buildContentArray(retryPrompt);

        const retryResponse = await genAI.models.generateContent({
          model: getEffectiveModel("story_improvement", "text"),
          contents: retryContents,
          config: {
            safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
          }
        });

        const retryText = retryResponse.text || "";
        if (!retryText.trim()) {
          if (retryResponse.promptFeedback?.blockReason) {
            throw new Error(`Retry failed: Content blocked (${retryResponse.promptFeedback.blockReason})`);
          }
          throw new Error("Retry failed: Empty response");
        }
        return retryText.trim();

      } catch (retryError) {
        logger.error("[expandPanelAction] Retry failed:", retryError as Error);
        // Fallback to template expansion if retry fails
        if (retryError instanceof Error && retryError.message.includes("blocked")) {
          logger.warn("[expandPanelAction] Content blocked, using template expansion fallback");
          return expandWithTemplate(currentAction, context);
        }
        throw new Error(`Action expansion failed: Content may violate safety policies. (${(retryError as Error).message})`);
      }
    }

    // If error is not related to content blocking, try template fallback as last resort
    if (!err.message?.includes("blocked") && !err.message?.includes("PROHIBITED_CONTENT")) {
      logger.warn("[expandPanelAction] AI expansion failed with non-blocking error, using template fallback:", err.message);
      return expandWithTemplate(currentAction, context);
    }

    logger.error("[expandPanelAction] Error calling Gemini API:", error as Error);
    throw error;
  }
}

/**
 * Expand panel action if quality assessment indicates it's needed
 */
export async function expandPanelActionIfNeeded(
  currentAction: string,
  context?: {
    characters?: string[];
    dialogue?: string;
    setting?: string;
  }
): Promise<string> {
  const assessment = assessActionQuality(currentAction);

  if (assessment.needsExpansion) {
    logger.info(`[expandPanelActionIfNeeded] 自动扩展 action (质量评分: ${assessment.score.toFixed(2)}, 原因: ${assessment.reasons.join(', ')})`);
    try {
      return await expandPanelAction(currentAction, context);
    } catch (error) {
      logger.warn("[expandPanelActionIfNeeded] AI 扩展失败，使用模板扩展", error as Error);
      return expandWithTemplate(currentAction, context);
    }
  }

  return currentAction;
}
