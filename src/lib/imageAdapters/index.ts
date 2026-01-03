/**
 * Image Adapters Registry
 *
 * Central registry for image generation adapters.
 * Provides factory functions to get the appropriate adapter based on engine type.
 */

import { ImageAdapter, ImageGenEngine, isValidImageGenEngine } from "./types";
import { GeminiImageAdapter, isGeminiConfigured } from "./geminiAdapter";
import { DoubaoImageAdapter, isDoubaoConfigured } from "./doubaoAdapter";

// Singleton instances
let geminiAdapter: GeminiImageAdapter | null = null;
let doubaoAdapter: DoubaoImageAdapter | null = null;

/**
 * Get an image adapter for the specified engine
 */
export function getImageAdapter(engine: ImageGenEngine = "gemini"): ImageAdapter {
    switch (engine) {
        case "gemini":
            if (!geminiAdapter) {
                geminiAdapter = new GeminiImageAdapter();
            }
            return geminiAdapter;
        case "doubao":
            if (!doubaoAdapter) {
                doubaoAdapter = new DoubaoImageAdapter();
            }
            return doubaoAdapter;
        default:
            // Fallback to gemini for unknown engines
            if (!geminiAdapter) {
                geminiAdapter = new GeminiImageAdapter();
            }
            return geminiAdapter;
    }
}

/**
 * Check if a specific engine is configured
 */
export function isEngineConfigured(engine: ImageGenEngine): boolean {
    switch (engine) {
        case "gemini":
            return isGeminiConfigured();
        case "doubao":
            return isDoubaoConfigured();
        default:
            return false;
    }
}

/**
 * Get list of all configured engines
 */
export function getConfiguredEngines(): ImageGenEngine[] {
    const engines: ImageGenEngine[] = [];
    if (isGeminiConfigured()) engines.push("gemini");
    if (isDoubaoConfigured()) engines.push("doubao");
    return engines;
}

/**
 * Get the best available engine (prefers gemini, falls back to doubao)
 */
export function getBestAvailableEngine(): ImageGenEngine {
    if (isGeminiConfigured()) return "gemini";
    if (isDoubaoConfigured()) return "doubao";
    return "gemini"; // Default even if not configured
}

// Re-export types
export type { ImageAdapter, ImageGenEngine, ImageGenerationInput, ImageGenerationOutput, ImageUsageContext } from "./types";
export { isValidImageGenEngine } from "./types";
export { GeminiImageAdapter, isGeminiConfigured } from "./geminiAdapter";
export { DoubaoImageAdapter, isDoubaoConfigured } from "./doubaoAdapter";
// Re-export from unified model capabilities
export { getImageModelCapabilities, supportsAspectRatio, supportsResolution } from "@/lib/modelCapabilities";


