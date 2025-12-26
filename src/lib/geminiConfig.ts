/**
 * Gemini AI configuration and utility functions
 * Shared by all AI-related modules
 */

import { GoogleGenAI, GenerateContentResponse } from "@google/genai";

// ============================================================================
// Types and Interfaces
// ============================================================================

export interface ModelConfig {
    storyParse: string;
    actionAnalysis: string;
    imageGeneration: string;
    similarityCheck: string;
    comicModeDetection: string;
    tts: string;
}

export interface ImageGenerationResult {
    imageData: string;
    mimeType: string;
}

export interface ContentPart {
    text?: string;
    inlineData?: {
        mimeType: string;
        data: string;
    };
}

// ============================================================================
// Configuration
// ============================================================================

/**
 * Model naming conventions:
 * - Text/Image models: Use "models/" prefix (e.g., "models/gemini-3-pro-preview")
 * - TTS models: NO prefix (e.g., "gemini-2.5-pro-preview-tts")
 * 
 * Available models (as of 2024-12):
 * - Text: models/gemini-3-pro-preview, models/gemini-3-flash-preview
 * - Image: models/gemini-3-pro-image-preview
 * - TTS: gemini-2.5-pro-preview-tts, gemini-2.5-flash-preview-tts
 */
const DEFAULT_TEXT_MODEL = "models/gemini-3-flash-preview";
const DEFAULT_IMAGE_MODEL = "models/gemini-3-flash-preview";
const DEFAULT_TTS_MODEL = "gemini-2.5-flash-preview-tts";

export const DEFAULT_SIMILARITY_SCORE = 0.75;

export const MODEL_CONFIG: ModelConfig = {
    storyParse: process.env.STORY_PARSE_MODEL || DEFAULT_TEXT_MODEL,
    actionAnalysis: process.env.ACTION_ANALYSIS_MODEL || DEFAULT_TEXT_MODEL,
    imageGeneration: process.env.IMAGE_GEN_MODEL || DEFAULT_IMAGE_MODEL,
    similarityCheck: process.env.SIMILARITY_MODEL || DEFAULT_TEXT_MODEL,
    comicModeDetection: process.env.COMIC_MODE_DETECTION_MODEL || DEFAULT_TEXT_MODEL,
    tts: process.env.TTS_MODEL || DEFAULT_TTS_MODEL,
};

// Legacy exports for backward compatibility
export const TEXT_MODEL = MODEL_CONFIG.storyParse;
export const IMAGE_MODEL = MODEL_CONFIG.imageGeneration;

// Image generation configuration for consistent output dimensions
export const IMAGE_GENERATION_CONFIG = {
    aspectRatio: "1:1" as const,  // Square images (1024x1024 default)
};

// ============================================================================
// Client Initialization
// ============================================================================

if (!process.env.LLM_API_KEY) {
    console.warn("Warning: LLM_API_KEY is not set. API calls will fail.");
}

export const genAI = new GoogleGenAI({ apiKey: process.env.LLM_API_KEY || "" });

/**
 * Get the Gemini client instance
 */
export function getGeminiClient(): GoogleGenAI {
    return genAI;
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Extract image data from Gemini API response
 */
export function extractImageFromResponse(response: GenerateContentResponse): ImageGenerationResult | null {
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
export function buildContentArray(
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
export async function withRetry<T>(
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
