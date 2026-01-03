/**
 * Image Adapter Types
 *
 * Defines the interface for image generation adapters.
 * Follows the same pattern as TTS and Video adapters.
 */

export type ImageGenEngine = "gemini" | "doubao";

/**
 * Usage context for image generation
 * Different contexts may have different default parameters
 */
export type ImageUsageContext =
    | "character_reference"  // Character reference sheet (square, consistency-focused)
    | "scene_reference"      // Scene/environment reference
    | "panel"               // Story panel (supports various aspect ratios)
    | "end_frame";          // End frame for video interpolation

export interface ImageGenerationInput {
    prompt: string;
    referenceImages?: Array<{ data: string; mimeType?: string; label?: string }>;
    aspectRatio?: string;
    resolution?: "1K" | "2K" | "4K";
    /** Usage context for context-aware parameter handling */
    usageContext?: ImageUsageContext;
    /** Override the default model selection */
    modelOverride?: string;
}

export interface ImageGenerationOutput {
    imageData: string;  // Base64 encoded image data
    mimeType: string;
}

export interface ImageAdapter {
    engine: ImageGenEngine;

    /**
     * Generate an image from the given input
     */
    generate(input: ImageGenerationInput): Promise<ImageGenerationOutput>;

    /**
     * Check if the adapter is properly configured (API keys, etc.)
     */
    isConfigured(): boolean;
}

/**
 * Check if a string is a valid ImageGenEngine
 */
export function isValidImageGenEngine(engine: string): engine is ImageGenEngine {
    return engine === "gemini" || engine === "doubao";
}

