/**
 * Gemini AI configuration and utility functions
 * Shared by all AI-related modules
 * 
 * Note: This module is imported by both client and server code.
 * For full YAML configuration, use server-side modules that import from @/lib/config/server.
 */

import { GoogleGenAI, GenerateContentResponse } from "@google/genai";

// ============================================================================
// Types and Interfaces
// ============================================================================



export interface ImageGenerationResult {
    imageData: string;
    mimeType: string;
    prompt?: string;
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
 * Default values are defined here. For customization:
 * - Use environment variables (see .env.example)
 * - Or edit config/ai.yaml for server-side modules
 */
// Default model values (used as fallback when env vars are not set)


// Default parameter values
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_RETRY_BASE_DELAY_MS = 1000;
const DEFAULT_PANEL_GENERATION_MAX_RETRIES = 3;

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
 * Configured via environment variables with hardcoded fallbacks.
 */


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
    const effectiveMaxRetries = maxRetries ?? parseIntEnv(process.env.AI_MAX_RETRIES, DEFAULT_MAX_RETRIES);
    const effectiveBaseDelayMs = baseDelayMs ?? parseIntEnv(process.env.AI_RETRY_BASE_DELAY_MS, DEFAULT_RETRY_BASE_DELAY_MS);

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
