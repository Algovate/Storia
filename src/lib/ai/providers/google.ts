
import type { GenerateContentResponse } from "@google/genai";
import type { AIProvider, GenerateContentParams, UnifiedResponse, ImageGenerationInput, ImageGenerationOutput } from "./types";
import { genAI, extractImageFromResponse, buildContentArray } from "@/lib/ai/config";
// import { getEffectiveModel } from "@/lib/config/server"; // Removed to prevent client-side bundling
import { getImageModelCapabilities } from "@/lib/modelCapabilities";
import { inferAspectRatioFromResolution } from "@/lib/ai/resolutionResolver";

/**
 * Detects if a string is likely a base64-encoded string (without data: prefix)
 * vs a URL path. Base64 strings are typically long and contain only base64 characters.
 */
function isLikelyBase64(str: string): boolean {
    // Base64 strings are typically very long (images are usually > 1000 chars when base64 encoded)
    // and contain only base64 characters: A-Z, a-z, 0-9, +, /, = (with = for padding)
    if (str.length < 100) {
        return false; // Too short to be a base64 image
    }

    // Check if it contains only base64 characters (allowing for whitespace/newlines)
    const base64Pattern = /^[A-Za-z0-9+/=\s\n\r]*$/;
    if (!base64Pattern.test(str)) {
        return false;
    }

    // If it's very long (> 1000 chars) and matches base64 pattern, it's likely base64
    // URLs are typically much shorter
    return str.length > 1000;
}

interface ApiError extends Error {
    status?: number;
    code?: string;
    cause?: Error;
}

export class GoogleProvider implements AIProvider {
    id = "google";

    /**
     * Extracts text from a GenerateContentResponse, handling both method and property access
     */
    private extractTextFromResponse(response: GenerateContentResponse): string {
        // The Google GenAI SDK may have a .text() method or .text property
        // Check for method first (newer SDK versions)
        // Use 'any' to bypass type conflicts between SDK versions
        const responseWithMethod = response as any;
        const textProperty = responseWithMethod.text;

        if (textProperty) {
            if (typeof textProperty === 'function') {
                try {
                    return textProperty() as string;
                } catch (e) {
                    // Fallback or ignore if text() throws (e.g. safety blocks)
                    console.warn("[GoogleProvider] response.text() failed", e);
                }
            } else if (typeof textProperty === 'string') {
                return textProperty;
            }
        }

        // Fallback to nested structure (older SDK versions or when method/property unavailable)
        if (response?.candidates?.[0]?.content?.parts?.[0]?.text) {
            return response.candidates[0].content.parts[0].text;
        }

        return "";
    }

    /**
     * Handles API errors with consistent error messages and logging
     */
    private handleApiError(error: unknown, model: string, context: string): never {
        const err = error as ApiError;
        const errorMessage = err.message || String(error);

        // Provide more helpful error messages for common network issues
        if (errorMessage.includes("fetch failed") || errorMessage.includes("ECONNREFUSED") || errorMessage.includes("ENOTFOUND")) {
            const enhancedError = new Error(
                `Network error connecting to Google AI API: ${errorMessage}. ` +
                `Please check your internet connection, API key configuration (LLM_API_KEY), and firewall settings. ` +
                `Model: ${model}`
            );
            enhancedError.cause = err;
            console.error(`[GoogleProvider] Network Error (${context}):`, {
                message: errorMessage,
                model,
                code: err.code,
                status: err.status,
            });
            throw enhancedError;
        }

        // Handle API-specific errors
        if (err.status === 401 || err.status === 403) {
            const enhancedError = new Error(
                `Authentication failed: Invalid or missing API key. Please check your LLM_API_KEY environment variable.`
            );
            enhancedError.cause = err;
            throw enhancedError;
        }

        if (err.status === 404 || errorMessage.includes("not found")) {
            throw new Error(`Model unavailable (${model}). Please switch to a validated model.`);
        }

        if (err.status === 429 || errorMessage.includes("quota")) {
            throw new Error("Request limit exceeded or quota exhausted. Please try again later.");
        }

        if (err.status === 503 || errorMessage.includes("overloaded")) {
            throw new Error("Gemini service is busy. Please try again later.");
        }

        // Log and re-throw other errors with context
        console.error(`[GoogleProvider] API Error (${context}):`, {
            message: errorMessage,
            model,
            status: err.status,
            code: err.code,
        });
        throw error;
    }

    async generateContent(params: GenerateContentParams): Promise<UnifiedResponse> {
        try {
            const response = await genAI.models.generateContent(params);

            // Extract text safely
            let text = this.extractTextFromResponse(response);

            // If text is still empty, check for other reasons
            if (!text) {
                // 1. Check if prompt was blocked
                if (response.promptFeedback?.blockReason) {
                    text = `[Prompt Blocked: ${response.promptFeedback.blockReason}]`;
                }
                // 2. Check candidates
                else if (response?.candidates?.[0]) {
                    const candidate = response.candidates[0];
                    text = `[No text generated. FinishReason: ${candidate.finishReason}]`;

                    if (candidate.finishReason === "MAX_TOKENS") {
                        text += " (Try increasing Max Tokens)";
                    }

                    if (candidate.safetyRatings) {
                        interface SafetyRating {
                            category?: string;
                            probability?: string;
                        }
                        const safetyInfo = (candidate.safetyRatings as SafetyRating[])
                            .filter((r) => r.probability !== "NEGLIGIBLE")
                            .map((r) => `${r.category}: ${r.probability}`)
                            .join(", ");
                        if (safetyInfo) text += ` | Safety: ${safetyInfo}`;
                    }
                }
                // 3. No candidates
                else {
                    text = "[No response candidates returned]";
                }
            }


            return {
                text,
                candidates: response.candidates,
                usageMetadata: response.usageMetadata,
                promptFeedback: response.promptFeedback
            } as UnifiedResponse;
        } catch (error) {
            this.handleApiError(error, params.model, "generateContent");
        }
    }

    async generateImage(input: ImageGenerationInput): Promise<ImageGenerationOutput> {
        const { prompt, referenceImages, aspectRatio, resolution, size } = input;

        // Convert reference images to base64 if needed
        // buildContentArray expects base64 data (without data: prefix), not URLs/paths
        const images = referenceImages ? (await Promise.all(
            referenceImages.map(async (img) => {
                let base64Data = img.data;
                const mimeType = img.mimeType || "image/png";

                try {
                    // If already a data URI, extract the base64 portion
                    if (base64Data.startsWith("data:")) {
                        const parts = base64Data.split(",");
                        if (parts.length === 2) {
                            base64Data = parts[1];
                        }
                    }
                    // Check if it's likely already a base64 string (without data: prefix)
                    // This check must come BEFORE URL pattern checks because base64 strings
                    // can start with "/" (which is a valid base64 character)
                    else if (isLikelyBase64(base64Data)) {
                        // Already base64, use as-is
                    }
                    // If it's a URL (starts with / or http), convert to base64
                    else if (base64Data.startsWith("/") || base64Data.startsWith("http://") || base64Data.startsWith("https://")) {
                        let base64: string | undefined;

                        if (base64Data.startsWith("/")) {
                            // Public path - use loadPublicImageAsBase64
                            const { loadPublicImageAsBase64 } = await import("@/lib/image/operations");
                            // loadPublicImageAsBase64 will log detailed error information including absolute path
                            base64 = await loadPublicImageAsBase64(base64Data);

                            // If loading failed and we have label information, log the source entity
                            if (!base64 && img.label) {
                                console.warn(`[GoogleProvider] Image missing from entity: ${img.label}`);
                            }
                        } else {
                            // HTTP URL - fetch and convert
                            try {
                                const response = await fetch(base64Data);
                                if (response.ok) {
                                    const arrayBuffer = await response.arrayBuffer();
                                    base64 = Buffer.from(arrayBuffer).toString("base64");
                                } else {
                                    console.error(`[GoogleProvider] Failed to fetch image from URL: HTTP ${response.status} - ${base64Data.substring(0, 100)}...`);
                                }
                            } catch (error) {
                                console.error(`[GoogleProvider] Failed to fetch image from URL: ${base64Data.substring(0, 100)}...`, error);
                            }
                        }

                        if (base64) {
                            base64Data = base64;
                        } else {
                            // URL conversion failed - skip this image
                            // Error details are already logged above
                            return null;
                        }
                    }
                    // Assume it's already base64 (without data: prefix) - for shorter base64 strings
                    // that didn't match the isLikelyBase64 check
                    // This is handled by default - base64Data is already set

                    return {
                        data: base64Data,
                        mimeType,
                    };
                } catch (error) {
                    // Log error and skip this image
                    console.error(`[GoogleProvider] Failed to process image: ${img.label || base64Data.substring(0, 100)}`, error);
                    return null;
                }
            })
        )).filter((img): img is { data: string; mimeType: string } => img !== null) : undefined;

        const parts = buildContentArray(prompt, images);
        const contents = [{ parts }];

        // Select model and get its capabilities
        const modelToUse = await this.selectModel(input);
        const capabilities = getImageModelCapabilities(modelToUse);

        // Build imageConfig dynamically based on model capabilities
        const imageConfig: Record<string, string> = {};

        // Only add aspectRatio if the model supports it
        // Priority: explicit aspectRatio > inferred from size > model default
        let finalAspectRatio = aspectRatio;
        if (!finalAspectRatio && size) {
            finalAspectRatio = inferAspectRatioFromResolution(size);
        }
        if (!finalAspectRatio && capabilities.defaultAspectRatio) {
            finalAspectRatio = capabilities.defaultAspectRatio;
        }

        if (capabilities.supportsAspectRatio && finalAspectRatio) {
            imageConfig.aspectRatio = finalAspectRatio;
        }

        // Only add resolution/imageSize if the model supports it
        // Note: Google API uses preset values (1K, 2K, 4K), not explicit resolutions
        // If size is provided but resolution is not, we rely on aspectRatio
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

        let response: GenerateContentResponse;
        try {
            response = await genAI.models.generateContent({
                model: modelToUse,
                contents,
                config,
            });
        } catch (error: unknown) {
            this.handleApiError(error, modelToUse, "generateImage");
        }

        const imageResult = extractImageFromResponse(response);

        if (!imageResult) {
            const candidate = response.candidates?.[0];
            const finishReason = candidate?.finishReason;

            // Log detailed error info for debugging
            console.error(`[Google] Image generation failed. FinishReason: ${finishReason}`);
            if (finishReason === 'OTHER' || !finishReason) {
                console.error(`[Google] Full Response: ${JSON.stringify(response, null, 2)}`);
            }

            if (finishReason === 'SAFETY') {
                throw new Error("图片生成失败：内容被安全过滤器拦截 (SAFETY)。请尝试调整描述，避免敏感或成人内容。");
            } else if (finishReason === 'STOP') {
                // STOP usually means success for text, but for image it should have returned data
                console.error(`[Google] FinishReason is STOP but no image data found.`);
                throw new Error("图片生成失败：API返回成功状态但未包含图片数据。请稍后重试。");
            } else if (finishReason === 'MAX_TOKENS') {
                throw new Error("图片生成失败：提示词过长 (MAX_TOKENS)。请简化描述。");
            } else if (finishReason === 'OTHER') {
                throw new Error("图片生成失败：未知错误 (OTHER)。这可能是由于提示词触发了未知的过滤规则，或Google服务暂时不稳定。");
            } else {
                throw new Error(`图片生成失败：未返回图片数据 (原因：${finishReason || 'UNKNOWN'})`);
            }
        }

        return {
            imageData: imageResult.imageData,
            mimeType: imageResult.mimeType,
        };
    }

    private async selectModel(input: ImageGenerationInput): Promise<string> {
        if (input.modelOverride) {
            return input.modelOverride;
        }

        // Dynamic import to avoid client-side bundling
        const { getEffectiveModel } = await import("@/lib/config/server");

        if (input.resolution && input.resolution !== "1K") {
            return getEffectiveModel("high_fidelity_image_generation");
        }

        switch (input.usageContext) {
            case "character_reference":
                return getEffectiveModel("image_generation");
            case "panel":
            case "scene_reference":
            case "end_frame":
            default:
                return getEffectiveModel("image_generation");
        }
    }
}
