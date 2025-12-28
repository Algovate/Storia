/**
 * Gemini AI functions for story generation and image processing
 * Configuration and utilities are imported from geminiConfig.ts
 * File operations are imported from imageOperations.ts
 */

import { calculateColorSimilarity } from "./imageAnalysis";

// ============================================================================
// Error Handling Utilities
// ============================================================================

/**
 * Extract error information from unknown error type
 */
interface ErrorInfo {
  code?: number;
  message: string;
  status?: number;
}

function extractErrorInfo(error: unknown): ErrorInfo {
  if (error instanceof Error) {
    return {
      message: error.message,
    };
  }

  const errorObj = error as { status?: number; code?: number; error?: { code?: number; message?: string }; message?: string };
  return {
    code: errorObj?.status || errorObj?.code || errorObj?.error?.code,
    status: errorObj?.status,
    message: errorObj?.message || errorObj?.error?.message || String(error),
  };
}

/**
 * Check if error is quota-related
 */
function isQuotaError(errorInfo: ErrorInfo): boolean {
  return errorInfo.code === 429 ||
    errorInfo.message?.includes("quota") ||
    errorInfo.message?.includes("RESOURCE_EXHAUSTED") || false;
}

// Re-export config, types, and utilities
export {
  genAI,
  MODEL_CONFIG,
  TEXT_MODEL,
  IMAGE_MODEL,
  DEFAULT_SIMILARITY_SCORE,
  type ModelConfig,
  type ImageGenerationResult,
  extractImageFromResponse,
  buildContentArray,
  withRetry,
} from "./geminiConfig";

// Re-export image operations
export { saveImageToFile, generateThumbnail } from "./imageOperations";

// Import for local use
import {
  genAI,
  MODEL_CONFIG,

  IMAGE_GENERATION_CONFIG,
  type ImageGenerationResult,
  extractImageFromResponse,
  buildContentArray,
} from "./geminiConfig";

// ============================================================================
// Similarity Result Type
// ============================================================================

export interface SimilarityResult {
  vision: number;
  color: number;
  combined: number;
  // Error information
  visionError?: {
    type: "quota_exceeded" | "api_error" | "invalid_response" | "unknown";
    message?: string;
  };
  colorError?: {
    type: "api_error" | "unknown";
    message?: string;
  };
}

// ============================================================================
// Story Parsing
// ============================================================================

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

// ============================================================================
// Story Generation & Improvement
// ============================================================================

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

// ============================================================================
// Image Generation
// ============================================================================

export async function generateReferenceImage(
  characterName: string,
  appearance: string,
  clothing: string,
  colors: string,
  styleReferenceImageData?: string
): Promise<ImageGenerationResult> {
  let prompt = `Create a character reference sheet for a manga/anime style character:
Name: ${characterName}
Appearance: ${appearance}
Clothing: ${clothing}
Colors: ${colors}

Style: Clean manga/anime character design, front-facing portrait, white background, professional character sheet for animation production. Make it cute and expressive.`;

  if (styleReferenceImageData) {
    prompt = `Create a character reference sheet for a manga/anime style character:
Name: ${characterName}
Appearance: ${appearance}
Clothing: ${clothing}
Colors: ${colors}

IMPORTANT: Match the exact art style, line quality, coloring technique, and visual treatment of the reference character image provided.

Style: Clean manga/anime character design, front-facing portrait, white background, professional character sheet for animation production. Make it cute and expressive.`;
  }

  const images = styleReferenceImageData
    ? [{ data: styleReferenceImageData, mimeType: "image/png" }]
    : undefined;

  const contents = buildContentArray(prompt, images);

  const response = await genAI.models.generateContent({
    model: MODEL_CONFIG.imageGeneration,
    contents,
    config: {
      responseModalities: ["Text", "Image"],
      imageConfig: { aspectRatio: IMAGE_GENERATION_CONFIG.aspectRatio },
    },
  });

  const imageResult = extractImageFromResponse(response);
  if (!imageResult) {
    throw new Error("No image generated in response");
  }

  return imageResult;
}

export async function generateSceneImage(
  description: string,
  setting?: string,
  mood?: string,
  comicMode?: string
): Promise<ImageGenerationResult> {
  let prompt = `Create a background/environment illustration for a manga/comic scene.

Scene description: ${description}`;

  if (setting) prompt += `\nLocation: ${setting}`;
  if (mood) prompt += `\nMood/Atmosphere: ${mood}`;

  prompt += `\n\nStyle: ${comicMode === "action" ? "Dynamic, high-contrast manga background with dramatic lighting" : "Clean, atmospheric manga/anime background illustration"}.
  
Requirements:
- NO characters or people in the image
- Focus on environment, architecture, and atmosphere
- Establish the visual tone and lighting for this scene
- Professional quality background art suitable for comic panels`;

  const contents = buildContentArray(prompt);

  const response = await genAI.models.generateContent({
    model: MODEL_CONFIG.imageGeneration,
    contents,
    config: {
      responseModalities: ["Text", "Image"],
      imageConfig: { aspectRatio: IMAGE_GENERATION_CONFIG.aspectRatio },
    },
  });

  const imageResult = extractImageFromResponse(response);
  if (!imageResult) {
    throw new Error("No image generated in response");
  }

  return imageResult;
}

function strengthenPrompt(basePrompt: string, characterDescription: string, attempt: number): string {
  if (attempt === 1) return basePrompt;

  if (attempt === 2) {
    return basePrompt + `\n\nCRITICAL CONSISTENCY REQUIREMENT:
The character MUST maintain exact appearance matching: ${characterDescription}`;
  }

  return basePrompt + `\n\nMAXIMUM CONSISTENCY REQUIRED - FINAL ATTEMPT:
Character specification: ${characterDescription}
The character must look IDENTICAL to the reference in every aspect.`;
}

export async function generatePanelImage(
  action: string,
  emotion: string | null,
  cameraType: string | null,
  cameraAngle: string | null,
  dialogue: string | null,
  characterDescription: string,
  referenceImageData?: string,
  sceneReferenceImageData?: string,
  previousPanelData?: string,
  actionSemantic?: {
    category: string;
    phase: string;
    intensity: string;
    camera: string;
    fx_profile: string;
  } | null,
  comicMode?: string,
  retryAttempt?: number,
  usePreviousPanel?: boolean,
  aspectRatio?: string,
  narration?: string | null,
  imageStyle?: string | null,
  globalNegativePrompt?: string | null
): Promise<ImageGenerationResult> {
  const shouldUsePreviousPanel = usePreviousPanel !== false && previousPanelData !== undefined;

  let prompt = `Create a manga/comic panel:
Scene: ${action}
Character: ${characterDescription}`;

  if (emotion) prompt += `\nEmotion: ${emotion}`;

  // Build camera description with shot type and angle
  const effectiveCamera = actionSemantic?.camera || cameraType;
  const cameraAngleDescriptions: Record<string, string> = {
    "eye-level": "eye level shot",
    "high-angle": "high angle shot (looking down)",
    "low-angle": "low angle shot (looking up, character appears powerful)",
    "dutch": "dutch angle (tilted, creates tension)",
    "bird-eye": "bird's eye view (looking straight down)",
    "worm-eye": "worm's eye view (extreme low angle)",
  };

  let cameraPrompt = "";
  if (effectiveCamera) {
    cameraPrompt = `Camera: ${effectiveCamera}`;
  }
  if (cameraAngle && cameraAngle !== "eye-level") {
    const angleDesc = cameraAngleDescriptions[cameraAngle] || cameraAngle;
    cameraPrompt += cameraPrompt ? `, ${angleDesc}` : `Camera angle: ${angleDesc}`;
  }
  if (cameraPrompt) prompt += `\n${cameraPrompt}`;

  // Handle dialogue or narration
  if (narration) {
    // Narration scenes: focus on visual storytelling, may not need character speaking
    prompt += `\nNarration context: "${narration}" (this is a narration panel - emphasize visual storytelling and atmosphere, character may be shown in context but not necessarily speaking)`;
  } else if (dialogue) {
    prompt += `\nThe character is saying: "${dialogue}" (show appropriate facial expression, but DO NOT include any speech bubbles or text)`;
  }

  // Mode-specific styling
  if (comicMode === "action" && actionSemantic) {
    prompt += `\n\nAction Comic Mode:
- Action category: ${actionSemantic.category}
- Intensity: ${actionSemantic.intensity}
- Dynamic composition: Emphasize movement and impact`;
  } else if (comicMode === "industrial") {
    // Industrial mode: PRD 6.2 - 工业化/可读性优先，不追求插画精度
    prompt += `\n\nIndustrial Comic Style (PRD 6.2 compliant):
- Clean, simplified linework - prioritize readability over detail
- Manga-style B&W or light color palette, avoid complex shading
- Clear silhouettes and high contrast for quick scanning
- Minimal background detail - focus on character action
- Production-ready, storyboard-grade quality
- Consistent visual language suitable for rapid iteration`;
  }

  // Enhance prompt based on character attributes in description
  // The characterDescription already includes profession, storyRole, personality, and description
  // Add contextual guidance based on these attributes
  if (characterDescription.includes('Profession:')) {
    prompt += `\n\nCharacter Context: Consider the character's profession when depicting their appearance, posture, and any relevant props or accessories.`;
  }
  if (characterDescription.includes('Story role:')) {
    prompt += `\n\nNarrative Context: The character's story role should influence their visual presence and expression in the scene.`;
  }
  if (characterDescription.includes('Personality:')) {
    prompt += `\n\nPersonality Expression: Reflect the character's personality in their facial expression, body language, and overall demeanor.`;
  }

  // Style guidance based on mode or custom style
  if (imageStyle) {
    prompt += `\n\nCustom Style: ${imageStyle}. Ensure the visual style strictly adheres to this description.`;
  } else if (comicMode === "industrial") {
    prompt += `\n\nStyle: Clean manga panel, simplified linework, high readability. B&W or light color only. Focus on clarity over artistic detail.`;
  } else {
    prompt += `\n\nStyle: Professional manga panel, clean lines, expressive. Maintain consistency with the reference character design.`;
  }

  if (sceneReferenceImageData) {
    prompt += `\nIMPORTANT: Use the provided scene reference image for the background/environment. Adapt the angle/perspective as needed for the shot, but keep the architectural/environmental details consistent.`;
  }

  prompt += `\nIMPORTANT: Do not include any text, speech bubbles, or written dialogue in the image.`;

  if (globalNegativePrompt) {
    prompt += `\n\nAVOID: ${globalNegativePrompt}`;
  }

  if (retryAttempt && retryAttempt > 1) {
    prompt = strengthenPrompt(prompt, characterDescription, retryAttempt);
  }

  const images: Array<{ data: string; mimeType?: string }> = [];
  if (referenceImageData) images.push({ data: referenceImageData, mimeType: "image/png" });
  if (sceneReferenceImageData) images.push({ data: sceneReferenceImageData, mimeType: "image/png" });
  if (shouldUsePreviousPanel && previousPanelData) {
    images.push({ data: previousPanelData, mimeType: "image/png" });
  }

  const contents = buildContentArray(prompt, images.length > 0 ? images : undefined);

  // Use provided aspect ratio or fall back to config default
  const targetAspectRatio = aspectRatio || IMAGE_GENERATION_CONFIG.aspectRatio;

  const response = await genAI.models.generateContent({
    model: MODEL_CONFIG.imageGeneration,
    contents,
    config: {
      responseModalities: ["Text", "Image"],
      imageConfig: { aspectRatio: targetAspectRatio },
    },
  });

  const imageResult = extractImageFromResponse(response);
  if (!imageResult) {
    throw new Error("No image generated in response");
  }

  return imageResult;
}

// ============================================================================
// Image Analysis
// ============================================================================

export async function calculateImageSimilarity(
  image1Data: string,
  image2Data: string
): Promise<SimilarityResult> {
  const visionPrompt = `You are a character consistency checker for comic generation. Compare these two images and evaluate how similar the main character appears between them.

Focus on these key aspects:
1. Facial features (eyes, nose, mouth, face shape)
2. Hair style and color
3. Clothing and outfit design
4. Overall body proportions and build
5. Character's distinctive visual traits

Score guidelines:
- 0.9-1.0: Nearly identical character appearance
- 0.75-0.89: Same character with minor variations (acceptable)
- 0.60-0.74: Similar but noticeable differences (may need review)
- 0.0-0.59: Different character or significant inconsistency (reject)

Return ONLY a number between 0.0 and 1.0 representing the character similarity score.`;

  const contents = buildContentArray(visionPrompt, [
    { data: image1Data, mimeType: "image/png" },
    { data: image2Data, mimeType: "image/png" },
  ]);

  // Use conservative fallback (below lowest threshold of 0.75) to avoid false positives
  // If vision calculation fails, we want to fail the check rather than approve incorrectly
  let visionScore = 0.5; // Conservative fallback below normal mode threshold (0.75)
  let visionCalculationFailed = false;
  let visionError: SimilarityResult["visionError"] | undefined = undefined;

  try {
    const response = await genAI.models.generateContent({
      model: MODEL_CONFIG.similarityCheck,
      contents,
    });

    const score = parseFloat((response.text || "").trim());
    if (!isNaN(score)) {
      visionScore = Math.min(1.0, Math.max(0.0, score));
    } else {
      visionCalculationFailed = true;
      visionError = {
        type: "invalid_response",
        message: "Invalid score returned from API",
      };
      console.warn("Vision similarity calculation returned invalid score, using conservative fallback");
    }
  } catch (error: unknown) {
    visionCalculationFailed = true;
    const errorInfo = extractErrorInfo(error);

    if (isQuotaError(errorInfo)) {
      visionError = {
        type: "quota_exceeded",
        message: errorInfo.message,
      };
      console.error("Vision similarity calculation failed due to quota exceeded:", errorInfo.message);
    } else if (errorInfo.code || errorInfo.message) {
      visionError = {
        type: "api_error",
        message: errorInfo.message,
      };
      console.error("Vision similarity calculation failed with API error:", errorInfo.message);
    } else {
      visionError = {
        type: "unknown",
        message: errorInfo.message,
      };
      console.error("Vision similarity calculation failed with unknown error:", error);
    }
  }

  let colorScore = 0.5;
  let colorCalculationFailed = false;
  let colorError: SimilarityResult["colorError"] | undefined = undefined;

  try {
    colorScore = await calculateColorSimilarity(image1Data, image2Data);
  } catch (error: unknown) {
    colorCalculationFailed = true;
    const errorInfo = extractErrorInfo(error);
    colorError = {
      type: errorInfo.code ? "api_error" : "unknown",
      message: errorInfo.message,
    };
    console.error("Color similarity calculation failed:", errorInfo.message);
  }

  // Log warnings if calculations failed
  if (visionCalculationFailed || colorCalculationFailed) {
    console.warn(
      `Similarity calculation issues - Vision failed: ${visionCalculationFailed}, Color failed: ${colorCalculationFailed}`
    );
  }

  const combinedScore = visionScore * 0.7 + colorScore * 0.3;

  return {
    vision: visionScore,
    color: colorScore,
    combined: Math.min(1.0, Math.max(0.0, combinedScore)),
    ...(visionError && { visionError }),
    ...(colorError && { colorError }),
  };
}

export async function calculateImageSimilarityLegacy(
  image1Data: string,
  image2Data: string
): Promise<number> {
  const result = await calculateImageSimilarity(image1Data, image2Data);
  return result.combined;
}
