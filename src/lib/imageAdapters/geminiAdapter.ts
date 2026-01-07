/**
 * Gemini Image Adapter
 *
 * Implements image generation using Google Gemini API.
 * This is the primary/default image generation engine.
 * 
 * Supports dynamic parameter filtering based on model capabilities.
 */

import { ImageAdapter, ImageGenEngine, ImageGenerationInput, ImageGenerationOutput } from "./types";
import { genAI, extractImageFromResponse, buildContentArray } from "../geminiConfig";
import { getEffectiveModel } from "@/lib/config/server";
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

        if (input.resolution && input.resolution !== "1K") {
            return getEffectiveModel("high_fidelity_image_generation", "high_fidelity_image");
        }

        // Default model based on usage context
        switch (input.usageContext) {
            case "character_reference":
                // Character references prioritize consistency, use pro-image model
                return getEffectiveModel("image_generation", "image");
            case "panel":
            case "scene_reference":
            case "end_frame":
            default:
                return getEffectiveModel("image_generation", "image");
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

        let response;
        try {
            response = await genAI.models.generateContent({
                model: modelToUse,
                contents,
                config,
            });
        } catch (error: any) {
            console.error("Gemini API Call Failed", error);

            // Handle common error cases with friendly messages
            if (error.status === 404 || error.message?.includes("not found")) {
                throw new Error(`模型不可用 (${modelToUse})。请在设置中切换为通过验证的模型 (如 Gemini 3 Pro Image)。`);
            }
            if (error.status === 429 || error.message?.includes("quota")) {
                throw new Error("请求过于频繁或配额不足，请稍后重试。");
            }
            if (error.status === 503 || error.message?.includes("overloaded")) {
                throw new Error("Gemini 服务繁忙，请稍后重试。");
            }
            // Permission denied or API key issues
            if (error.status === 403) {
                throw new Error("API 密钥无效或无权限使用该模型。");
            }

            throw error;
        }

        const imageResult = extractImageFromResponse(response);
        if (!imageResult) {
            const candidate = response.candidates?.[0];
            const finishReason = candidate?.finishReason;
            const safetyRatings = candidate?.safetyRatings;

            console.error("Gemini Image Generation Failed", JSON.stringify({
                finishReason,
                safetyRatings,
                responseId: response.responseId,
                model: modelToUse,
                candidatesCount: response.candidates?.length,
                firstCandidateContent: response.candidates?.[0]?.content
            }, null, 2));

            if (finishReason === 'SAFETY') {
                throw new Error("图像生成失败：内容触发了安全过滤器");
            } else {
                throw new Error(`图像生成失败：无图像数据 (Reason: ${finishReason || 'Unknown'})`);
            }
        }

        return {
            imageData: imageResult.imageData,
            mimeType: imageResult.mimeType,
        };
    }
}
