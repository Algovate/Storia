/**
 * Gemini Image Adapter
 *
 * Implements image generation using Google Gemini API.
 * This is the primary/default image generation engine.
 */

import { ImageAdapter, ImageGenEngine, ImageGenerationInput, ImageGenerationOutput } from "./types";
import { genAI, MODEL_CONFIG, IMAGE_GENERATION_CONFIG, extractImageFromResponse, buildContentArray } from "../geminiConfig";

/**
 * Check if Gemini is properly configured
 */
export function isGeminiConfigured(): boolean {
    return !!process.env.LLM_API_KEY;
}

export class GeminiImageAdapter implements ImageAdapter {
    engine: ImageGenEngine = "gemini";

    isConfigured(): boolean {
        return isGeminiConfigured();
    }

    async generate(input: ImageGenerationInput): Promise<ImageGenerationOutput> {
        const { prompt, referenceImages, aspectRatio, resolution } = input;

        // Build content array with prompt and reference images
        const images = referenceImages?.map(img => ({
            data: img.data,
            mimeType: img.mimeType || "image/png",
        }));

        const contents = buildContentArray(prompt, images);

        // Determine model based on resolution (high-fidelity uses different model)
        const useHighFidelity = resolution && resolution !== "1K";
        const modelToUse = useHighFidelity
            ? MODEL_CONFIG.highFidelityImageGeneration
            : MODEL_CONFIG.imageGeneration;

        // Build image config
        const imageConfig: { aspectRatio: string; imageSize?: string } = {
            aspectRatio: aspectRatio || IMAGE_GENERATION_CONFIG.aspectRatio,
        };
        if (useHighFidelity && resolution) {
            imageConfig.imageSize = resolution;
        }

        const response = await genAI.models.generateContent({
            model: modelToUse,
            contents,
            config: {
                responseModalities: ["Text", "Image"],
                imageConfig,
            },
        });

        const imageResult = extractImageFromResponse(response);
        if (!imageResult) {
            throw new Error("No image generated in Gemini response");
        }

        return {
            imageData: imageResult.imageData,
            mimeType: imageResult.mimeType,
        };
    }
}
