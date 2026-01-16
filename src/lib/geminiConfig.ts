/**
 * Gemini AI configuration and utility functions
 * Shared by all AI-related modules
 * 
 * Note: This module is imported by both client and server code.
 * For full YAML configuration, use server-side modules that import from @/lib/config/server.
 */

import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { getAIConfig } from "@/lib/config/server";

// Setup proxy support for HTTP requests
// Proxy URL is stored in environment variables (sensitive credential)
// Proxy behavior logic is configured in config/ai.yaml (loaded server-side)
const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy || 
                 process.env.HTTP_PROXY || process.env.http_proxy;

if (proxyUrl) {
    // Load proxy configuration from config file (behavioral logic)
    let proxyConfig: { enabled: boolean; preferred_method: "undici" | "global-agent"; fallback_enabled: boolean };
    try {
        const aiConfig = getAIConfig();
        proxyConfig = aiConfig.proxy || {
            enabled: true,
            preferred_method: "undici",
            fallback_enabled: true,
        };
    } catch (e) {
        // If config not available (e.g., client-side), use defaults
        console.warn('[geminiConfig] Failed to load proxy config, using defaults:', e);
        proxyConfig = {
            enabled: true,
            preferred_method: "undici",
            fallback_enabled: true,
        };
    }

    // Check if proxy is enabled in config
    if (!proxyConfig.enabled) {
        console.log('[geminiConfig] Proxy URL is set but proxy is disabled in config');
    } else {
        console.log(`[geminiConfig] Configuring proxy: ${proxyUrl} (method: ${proxyConfig.preferred_method})`);
        
        let configured = false;

        // Method 1: Use undici to replace global fetch (Node.js 18+)
        if (proxyConfig.preferred_method === "undici") {
            try {
                // eslint-disable-next-line @typescript-eslint/no-require-imports
                const { fetch: undiciFetch, ProxyAgent } = require('undici');
                const proxyAgent = new ProxyAgent(proxyUrl);
                
                // Replace global fetch with undici fetch that supports proxy
                globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
                    const urlStr = typeof url === 'string' ? url : url.toString();
                    if (urlStr.includes('generativelanguage.googleapis.com')) {
                        console.log(`[geminiConfig] Using proxy for request to: ${urlStr}`);
                    }
                    return undiciFetch(url, {
                        ...init,
                        dispatcher: proxyAgent,
                    } as any);
                }) as typeof fetch;
                
                console.log('[geminiConfig] Successfully configured undici fetch with proxy');
                configured = true;
            } catch (e) {
                console.warn('[geminiConfig] Failed to configure undici fetch:', e);
                // If preferred method failed and fallback enabled, allow trying global-agent
                if (proxyConfig.fallback_enabled) {
                    configured = false; // Allow fallback
                }
            }
        }

        // Method 2: Use global-agent (preferred method or fallback)
        if (!configured && (proxyConfig.preferred_method === "global-agent" || proxyConfig.fallback_enabled)) {
            try {
                process.env.GLOBAL_AGENT_HTTP_PROXY = proxyUrl;
                process.env.GLOBAL_AGENT_HTTPS_PROXY = proxyUrl;
                // eslint-disable-next-line @typescript-eslint/no-require-imports
                const { bootstrap } = require('global-agent');
                bootstrap();
                console.log('[geminiConfig] Successfully configured global-agent');
                configured = true;
            } catch (e) {
                console.warn('[geminiConfig] Failed to configure global-agent:', e);
                // global-agent not available, continue without it
            }
        }

        if (!configured) {
            console.warn('[geminiConfig] Failed to configure proxy with any method');
        }
    }
}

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
// getAIConfig is already imported above

// Default model values (used as fallback when config is missing - though config is required on server)



/**
 * Model configuration - each function can use a different model
 * Configured via environment variables with hardcoded fallbacks.
 */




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
    // Use centralized config
    const config = getAIConfig().retry;
    const effectiveMaxRetries = maxRetries ?? config.max_retries;
    const effectiveBaseDelayMs = baseDelayMs ?? config.base_delay_ms;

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
