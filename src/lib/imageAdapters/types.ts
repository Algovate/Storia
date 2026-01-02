/**
 * Image Adapter Types
 *
 * Defines the interface for image generation adapters.
 * Follows the same pattern as TTS and Video adapters.
 */

export type ImageGenEngine = "gemini" | "doubao";

export interface ImageGenerationInput {
    prompt: string;
    referenceImages?: Array<{ data: string; mimeType?: string; label?: string }>;
    aspectRatio?: string;
    resolution?: "1K" | "2K" | "4K";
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
