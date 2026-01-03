/**
 * Gemini Image Adapter
 *
 * Implements image generation using Google Gemini API.
 * This is the primary/default image generation engine.
 * 
 * Supports dynamic parameter filtering based on model capabilities.
 */

import { ImageAdapter, ImageGenEngine, ImageGenerationInput, ImageGenerationOutput } from "./types";
import { genAI, MODEL_CONFIG, extractImageFromResponse, buildContentArray } from "../geminiConfig";
import { getImageModelCapabilities } from "@/lib/modelCapabilities";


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

    /**
     * Select the appropriate model based on input context and options
     */
    private selectModel(input: ImageGenerationInput): string {
        // If model override is specified, use it
        if (input.modelOverride) {
            return input.modelOverride;
        }

        // For high-fidelity requests (resolution > 1K), use high-fidelity model
        if (input.resolution && input.resolution !== "1K") {
            return MODEL_CONFIG.highFidelityImageGeneration;
        }

        // Default model based on usage context
        switch (input.usageContext) {
            case "character_reference":
                // Character references prioritize consistency, use pro-image model
                return MODEL_CONFIG.imageGeneration;
            case "panel":
            case "scene_reference":
            case "end_frame":
            default:
                return MODEL_CONFIG.imageGeneration;
        }
    }

    async generate(input: ImageGenerationInput): Promise<ImageGenerationOutput> {
        const { prompt, referenceImages, aspectRatio, resolution } = input;

        // Build content array with prompt and reference images
        const images = referenceImages?.map(img => ({
            data: img.data,
            mimeType: img.mimeType || "image/png",
        }));

        const contents = buildContentArray(prompt, images);

        // Select model and get its capabilities
        const modelToUse = this.selectModel(input);
        const capabilities = getImageModelCapabilities(modelToUse);

        // Build imageConfig dynamically based on model capabilities
        const imageConfig: Record<string, string> = {};

        // Only add aspectRatio if the model supports it
        if (capabilities.supportsAspectRatio && aspectRatio) {
            imageConfig.aspectRatio = aspectRatio;
        }

        // Only add resolution/imageSize if the model supports it
        if (capabilities.supportsResolution && resolution) {
            imageConfig.imageSize = resolution;
        }

        // Build the config object - only include imageConfig if it has properties
        const config: Record<string, unknown> = {
            responseModalities: ["Text", "Image"],
        };

        if (Object.keys(imageConfig).length > 0) {
            config.imageConfig = imageConfig;
        }

        const response = await genAI.models.generateContent({
            model: modelToUse,
            contents,
            config,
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
