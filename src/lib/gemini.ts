import { GoogleGenAI } from "@google/genai";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import sharp from "sharp";

// ============================================================================
// Types and Interfaces
// ============================================================================

export interface ModelConfig {
  storyParse: string;
  actionAnalysis: string;
  imageGeneration: string;
  similarityCheck: string;
  comicModeDetection: string;
}

interface ImageGenerationResult {
  imageData: string;
  mimeType: string;
}

interface ContentPart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

// ============================================================================
// Configuration
// ============================================================================

const DEFAULT_TEXT_MODEL = "models/gemini-3-flash-preview";
const DEFAULT_IMAGE_MODEL = "models/gemini-3-flash-preview";
export const DEFAULT_SIMILARITY_SCORE = 0.75;

export const MODEL_CONFIG: ModelConfig = {
  storyParse: process.env.STORY_PARSE_MODEL || DEFAULT_TEXT_MODEL,
  actionAnalysis: process.env.ACTION_ANALYSIS_MODEL || DEFAULT_TEXT_MODEL,
  imageGeneration: process.env.IMAGE_GEN_MODEL || DEFAULT_IMAGE_MODEL,
  similarityCheck: process.env.SIMILARITY_MODEL || DEFAULT_TEXT_MODEL,
  comicModeDetection: process.env.COMIC_MODE_DETECTION_MODEL || DEFAULT_TEXT_MODEL,
};

// Legacy exports for backward compatibility (deprecated)
export const TEXT_MODEL = MODEL_CONFIG.storyParse;
export const IMAGE_MODEL = MODEL_CONFIG.imageGeneration;

// ============================================================================
// Client Initialization
// ============================================================================

if (!process.env.LLM_API_KEY) {
  console.warn("Warning: LLM_API_KEY is not set. API calls will fail.");
}

export const genAI = new GoogleGenAI({ apiKey: process.env.LLM_API_KEY || "" });

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Extract image data from Gemini API response
 */
function extractImageFromResponse(response: any): ImageGenerationResult | null {
  if (!response.candidates?.[0]?.content?.parts) {
    return null;
  }

  for (const part of response.candidates[0].content.parts) {
    if (part.inlineData) {
      return {
        imageData: part.inlineData.data as string,
        mimeType: part.inlineData.mimeType || "image/png",
      };
    }
  }

  return null;
}

/**
 * Build content array with text and optional images
 */
function buildContentArray(
  text: string,
  images?: Array<{ data: string; mimeType?: string }>
): ContentPart[] {
  const content: ContentPart[] = [{ text }];

  if (images) {
    for (const image of images) {
      content.push({
        inlineData: {
          mimeType: image.mimeType || "image/png",
          data: image.data,
        },
      });
    }
  }

  return content;
}

/**
 * Retry helper with exponential backoff
 */
async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelayMs: number = 1000
): Promise<T> {
  let lastError: Error | undefined;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      if (attempt < maxRetries - 1) {
        const delay = baseDelayMs * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError;
}

// ============================================================================
// Story Parsing
// ============================================================================

/**
 * Parse story into scenes and panels using Gemini
 */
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
      "colors": "主要颜色（如：金色头发，蓝色眼睛，白色衣服）"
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
          "cameraType": "镜头类型（close-up/medium/wide）",
          "dialogue": "台词（可选）"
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
5. 只输出 JSON，不要其他解释`;

  const response = await genAI.models.generateContent({
    model: MODEL_CONFIG.storyParse,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
    },
  });

  const text = response.text || "";

  if (!text.trim()) {
    throw new Error("Failed to parse story: Empty response");
  }

  return JSON.parse(text);
}

// ============================================================================
// Image Generation
// ============================================================================

/**
 * Generate character reference image using Gemini
 */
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

IMPORTANT: Match the exact art style, line quality, coloring technique, and visual treatment of the reference character image provided. Use the same:
- Line thickness and style
- Coloring approach (flat colors, gradients, shading style)
- Character sheet format and layout
- Overall visual aesthetic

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
    },
  });

  const imageResult = extractImageFromResponse(response);
  if (!imageResult) {
    throw new Error("No image generated in response");
  }

  return imageResult;
}

/**
 * Generate panel image using edit-based approach
 */
export async function generatePanelImage(
  action: string,
  emotion: string | null,
  cameraType: string | null,
  dialogue: string | null,
  characterDescription: string,
  referenceImageData?: string,
  previousPanelData?: string,
  actionSemantic?: {
    category: string;
    phase: string;
    intensity: string;
    camera: string;
    fx_profile: string;
  } | null,
  comicMode?: string
): Promise<ImageGenerationResult> {
  let prompt = `Create a manga/comic panel:
Scene: ${action}
Character: ${characterDescription}`;

  if (emotion) {
    prompt += `\nEmotion: ${emotion}`;
  }

  const effectiveCamera = actionSemantic?.camera || cameraType;
  if (effectiveCamera) {
    prompt += `\nCamera angle: ${effectiveCamera}`;
  }

  if (dialogue) {
    prompt += `\nThe character is saying: "${dialogue}" (show appropriate facial expression and mouth shape, but DO NOT include any speech bubbles or text in the image)`;
  }

  if (comicMode === "action" && actionSemantic) {
    prompt += `\n\nAction Comic Mode:
- Action category: ${actionSemantic.category}
- Action phase: ${actionSemantic.phase}
- Intensity: ${actionSemantic.intensity}
- Recommended camera: ${actionSemantic.camera}
- Dynamic composition: Emphasize movement and impact
- High energy: Show power and intensity in the action`;
  }

  prompt += `\n\nStyle: Professional manga panel, clean lines, expressive. Maintain consistency with the reference character design.`;
  prompt += `\nIMPORTANT: Do not include any text, speech bubbles, sound effects, or written dialogue in the image. The image should be clean, showing only the visual elements.`;

  const images: Array<{ data: string; mimeType?: string }> = [];
  if (referenceImageData) {
    images.push({ data: referenceImageData, mimeType: "image/png" });
  }
  if (previousPanelData) {
    images.push({ data: previousPanelData, mimeType: "image/png" });
  }

  const contents = buildContentArray(prompt, images.length > 0 ? images : undefined);

  const response = await genAI.models.generateContent({
    model: MODEL_CONFIG.imageGeneration,
    contents,
    config: {
      responseModalities: ["Text", "Image"],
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

/**
 * Calculate similarity between two images using vision model
 */
export async function calculateImageSimilarity(
  image1Data: string,
  image2Data: string
): Promise<number> {
  const similarityPrompt = `Compare these two images and determine how similar the main character looks between them.
Consider: face shape, hair style, hair color, eye color, clothing, overall appearance.
Return ONLY a number between 0.0 and 1.0 where:
- 1.0 = identical character
- 0.8+ = very similar, consistent character
- 0.6-0.8 = somewhat similar
- <0.6 = different character

Just output the number, nothing else.`;

  const contents = buildContentArray(similarityPrompt, [
    { data: image1Data, mimeType: "image/png" },
    { data: image2Data, mimeType: "image/png" },
  ]);

  try {
    const response = await genAI.models.generateContent({
      model: MODEL_CONFIG.similarityCheck,
      contents,
    });

    const text = (response.text || "").trim();
    const score = parseFloat(text);

    if (isNaN(score)) {
      return DEFAULT_SIMILARITY_SCORE;
    }

    return Math.min(1.0, Math.max(0.0, score));
  } catch (error) {
    console.error("Similarity calculation failed:", error);
    return DEFAULT_SIMILARITY_SCORE;
  }
}

// ============================================================================
// File Operations
// ============================================================================

/**
 * Save base64 image to file and return URL path
 */
export async function saveImageToFile(
  imageData: string,
  filename: string,
  directory: string = "public/images"
): Promise<string> {
  const fullDir = path.join(process.cwd(), directory);
  await fs.mkdir(fullDir, { recursive: true });

  const filePath = path.join(fullDir, filename);
  const buffer = Buffer.from(imageData, "base64");
  await fs.writeFile(filePath, buffer);

  return `/${directory.replace("public/", "")}/${filename}`;
}

/**
 * Generate thumbnail from base64 image data
 */
export async function generateThumbnail(
  imageData: string,
  filename: string,
  directory: string = "public/images",
  width: number = 400,
  height: number = 500
): Promise<string> {
  const fullDir = path.join(process.cwd(), directory);
  await fs.mkdir(fullDir, { recursive: true });

  const thumbnailFilename = filename.replace(/\.(png|jpg|jpeg)$/i, "_thumb.$1");
  const filePath = path.join(fullDir, thumbnailFilename);
  const buffer = Buffer.from(imageData, "base64");

  await sharp(buffer)
    .resize(width, height, {
      fit: "contain",
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    })
    .png()
    .toFile(filePath);

  return `/${directory.replace("public/", "")}/${thumbnailFilename}`;
}
