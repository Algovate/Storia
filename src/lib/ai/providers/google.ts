
import { AIProvider, GenerateContentParams, UnifiedResponse, ImageGenerationInput, ImageGenerationOutput } from "./types";
import { genAI, extractImageFromResponse, buildContentArray } from "@/lib/geminiConfig";
import { getEffectiveModel } from "@/lib/config/server";
import { getImageModelCapabilities } from "@/lib/modelCapabilities";

export class GoogleProvider implements AIProvider {
    id = "google";

    async generateContent(params: GenerateContentParams): Promise<UnifiedResponse> {
        try {
            const response = await genAI.models.generateContent(params);
            return response as unknown as UnifiedResponse;
        } catch (error) {
            console.error("[GoogleProvider] API Error:", error);
            throw error;
        }
    }

    async generateImage(input: ImageGenerationInput): Promise<ImageGenerationOutput> {
        const { prompt, referenceImages, aspectRatio, resolution } = input;

        // Build content array with prompt and reference images
        const images = referenceImages?.map(img => ({
            data: img.data,
            mimeType: img.mimeType || "image/png",
        }));

        const parts = buildContentArray(prompt, images);
        const contents = [{ parts }];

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

        // Build the config object
        const config: Record<string, unknown> = {
            responseModalities: ["Text", "Image"],
        };

        if (Object.keys(imageConfig).length > 0) {
            config.imageConfig = imageConfig;
        }

        let response;
        try {
            response = await genAI.models.generateContent({
                model: modelToUse,
                contents,
                config,
            });
        } catch (error: any) {
            console.error("[GoogleProvider] Image API Call Failed", error);
            // Handle error mapping similar to adapter
            if (error.status === 404 || error.message?.includes("not found")) {
                throw new Error(`Model unavailable (${modelToUse}). Please switch to a validated model (e.g., Gemini 3 Pro Image).`);
            }
            if (error.status === 429 || error.message?.includes("quota")) {
                throw new Error("Request limit exceeded or quota exhausted. Please try again later.");
            }
            if (error.status === 503 || error.message?.includes("overloaded")) {
                throw new Error("Gemini service is busy. Please try again later.");
            }
            if (error.status === 403) {
                throw new Error("Invalid API Key or permission denied.");
            }
            throw error;
        }

        const imageResult = extractImageFromResponse(response);
        if (!imageResult) {
            const candidate = response.candidates?.[0];
            const finishReason = candidate?.finishReason;

            if (finishReason === 'SAFETY') {
                throw new Error("Image generation failed: Content blocked by safety filters.");
            } else {
                throw new Error(`Image generation failed: No image data returned (Reason: ${finishReason || 'Unknown'})`);
            }
        }

        return {
            imageData: imageResult.imageData,
            mimeType: imageResult.mimeType,
        };
    }

    private selectModel(input: ImageGenerationInput): string {
        if (input.modelOverride) {
            return input.modelOverride;
        }

        if (input.resolution && input.resolution !== "1K") {
            return getEffectiveModel("high_fidelity_image_generation", "high_fidelity_image");
        }

        switch (input.usageContext) {
            case "character_reference":
                return getEffectiveModel("image_generation", "image");
            case "panel":
            case "scene_reference":
            case "end_frame":
            default:
                return getEffectiveModel("image_generation", "image");
        }
    }
}
