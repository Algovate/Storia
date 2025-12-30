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
    storyGeneration: string;
    storyImprovement: string;
    actionAnalysis: string;
    imageGeneration: string;
    similarityCheck: string;
    comicModeDetection: string;
    videoAnalysis: string;
    tts: string;
}

export interface AIConfig {
    models: ModelConfig;
    maxRetries: number;
    retryBaseDelayMs: number;
    panelGenerationMaxRetries: number;
    temperature?: number;
    maxTokens?: number;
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
// Default model values (used as fallback when env vars are not set)
const DEFAULT_TEXT_MODEL = "models/gemini-3-flash-preview";
const DEFAULT_IMAGE_MODEL = "models/gemini-3-flash-preview";
const DEFAULT_TTS_MODEL = "gemini-2.5-flash-preview-tts";

// Default parameter values
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_RETRY_BASE_DELAY_MS = 1000;
const DEFAULT_PANEL_GENERATION_MAX_RETRIES = 3;

export const DEFAULT_SIMILARITY_SCORE = 0.75;

/**
 * Parse integer from environment variable with fallback
 */
function parseIntEnv(envVar: string | undefined, defaultValue: number): number {
    if (!envVar) return defaultValue;
    const parsed = parseInt(envVar, 10);
    return isNaN(parsed) ? defaultValue : parsed;
}

/**
 * Parse float from environment variable with fallback
 */
function parseFloatEnv(envVar: string | undefined, defaultValue?: number): number | undefined {
    if (!envVar) return defaultValue;
    const parsed = parseFloat(envVar);
    return isNaN(parsed) ? defaultValue : parsed;
}

/**
 * Model configuration - each function can use a different model
 */
export const MODEL_CONFIG: ModelConfig = {
    storyParse: process.env.STORY_PARSE_MODEL || DEFAULT_TEXT_MODEL,
    storyGeneration: process.env.STORY_GENERATION_MODEL || DEFAULT_TEXT_MODEL,
    storyImprovement: process.env.STORY_IMPROVEMENT_MODEL || DEFAULT_TEXT_MODEL,
    actionAnalysis: process.env.ACTION_ANALYSIS_MODEL || DEFAULT_TEXT_MODEL,
    imageGeneration: process.env.IMAGE_GEN_MODEL || DEFAULT_IMAGE_MODEL,
    similarityCheck: process.env.SIMILARITY_MODEL || DEFAULT_TEXT_MODEL,
    comicModeDetection: process.env.COMIC_MODE_DETECTION_MODEL || DEFAULT_TEXT_MODEL,
    videoAnalysis: process.env.VIDEO_ANALYSIS_MODEL || DEFAULT_TEXT_MODEL,
    tts: process.env.TTS_MODEL || DEFAULT_TTS_MODEL,
};

/**
 * Complete AI configuration including models and parameters
 */
export const AI_CONFIG: AIConfig = {
    models: MODEL_CONFIG,
    maxRetries: parseIntEnv(process.env.AI_MAX_RETRIES, DEFAULT_MAX_RETRIES),
    retryBaseDelayMs: parseIntEnv(process.env.AI_RETRY_BASE_DELAY_MS, DEFAULT_RETRY_BASE_DELAY_MS),
    panelGenerationMaxRetries: parseIntEnv(process.env.AI_PANEL_GENERATION_MAX_RETRIES, DEFAULT_PANEL_GENERATION_MAX_RETRIES),
    temperature: parseFloatEnv(process.env.AI_TEMPERATURE),
    maxTokens: (() => {
        const envValue = process.env.AI_MAX_TOKENS;
        if (!envValue) return undefined;
        const parsed = parseInt(envValue, 10);
        return isNaN(parsed) ? undefined : parsed;
    })(),
};

// Validate configuration on startup (only log once, using global to persist across hot reloads)
declare global {
    // eslint-disable-next-line no-var
    var _aiConfigLogged: boolean | undefined;
}

if (process.env.NODE_ENV !== "test" && !globalThis._aiConfigLogged) {
    globalThis._aiConfigLogged = true;
    if (!process.env.LLM_API_KEY) {
        console.warn("⚠️  Warning: LLM_API_KEY is not set. API calls will fail.");
    }

    // Log model configuration (without sensitive data)
    console.log("📋 AI Configuration:");
    console.log(`   Models: ${Object.keys(MODEL_CONFIG).length} configured`);
    console.log(`   Max Retries: ${AI_CONFIG.maxRetries}`);
    console.log(`   Retry Base Delay: ${AI_CONFIG.retryBaseDelayMs}ms`);
    console.log(`   Panel Generation Max Retries: ${AI_CONFIG.panelGenerationMaxRetries}`);
    if (AI_CONFIG.temperature !== undefined) {
        console.log(`   Temperature: ${AI_CONFIG.temperature}`);
    }
    if (AI_CONFIG.maxTokens !== undefined) {
        console.log(`   Max Tokens: ${AI_CONFIG.maxTokens}`);
    }
}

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
 * Uses environment variable configuration if available, otherwise uses provided parameters
 */
export async function withRetry<T>(
    fn: () => Promise<T>,
    maxRetries?: number,
    baseDelayMs?: number
): Promise<T> {
    // Use environment variable config if parameters not provided
    const effectiveMaxRetries = maxRetries ?? AI_CONFIG.maxRetries;
    const effectiveBaseDelayMs = baseDelayMs ?? AI_CONFIG.retryBaseDelayMs;

    let lastError: Error | undefined;
    for (let attempt = 0; attempt < effectiveMaxRetries; attempt++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error as Error;
            if (attempt < effectiveMaxRetries - 1) {
                const delay = effectiveBaseDelayMs * Math.pow(2, attempt);
                await new Promise((resolve) => setTimeout(resolve, delay));
            }
        }
    }
    throw lastError;
}
