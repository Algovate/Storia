
import { AIProvider, GenerateContentParams, UnifiedResponse, ImageGenerationInput, ImageGenerationOutput } from "./types";
import { genAI, extractImageFromResponse, buildContentArray } from "@/lib/geminiConfig";
import { getEffectiveModel } from "@/lib/config/server";
import { getImageModelCapabilities } from "@/lib/modelCapabilities";
import type { GenerateContentResponse } from "@google/genai";

export class GoogleProvider implements AIProvider {
    id = "google";

    async generateContent(params: GenerateContentParams): Promise<UnifiedResponse> {
        try {
            const response = await genAI.models.generateContent(params);

            // Extract text safely
            let text = "";
            // The NEW Google GenAI SDK (0.0.1+) response has a .text() method
            // heavily relying on correct typing here, but runtime check is safer
            if (response && typeof (response as any).text === 'function') {
                try {
                    text = (response as any).text();
                } catch (e) {
                    // Fallback or ignore if text() throws (e.g. safety blocks)
                    console.warn("[GoogleProvider] response.text() failed", e);
                }
            } else if (response?.candidates?.[0]?.content?.parts?.[0]?.text) {
                // Fallback for raw objects or older SDK interactions
                text = response.candidates[0].content.parts[0].text;
            }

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
            const err = error as Error & { status?: number; code?: string; cause?: Error };
            const errorMessage = err.message || String(error);
            
            // Provide more helpful error messages for common network issues
            if (errorMessage.includes("fetch failed") || errorMessage.includes("ECONNREFUSED") || errorMessage.includes("ENOTFOUND")) {
                const enhancedError = new Error(
                    `Network error connecting to Google AI API: ${errorMessage}. ` +
                    `Please check your internet connection, API key configuration (LLM_API_KEY), and firewall settings. ` +
                    `Model: ${params.model}`
                );
                enhancedError.cause = err;
                console.error("[GoogleProvider] Network Error:", {
                    message: errorMessage,
                    model: params.model,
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
            
            if (err.status === 429) {
                const enhancedError = new Error(
                    `Rate limit exceeded. Please try again later or check your API quota.`
                );
                enhancedError.cause = err;
                throw enhancedError;
            }
            
            if (err.status === 503) {
                const enhancedError = new Error(
                    `Google AI service is temporarily unavailable. Please try again later.`
                );
                enhancedError.cause = err;
                throw enhancedError;
            }
            
            // Log and re-throw other errors with context
            console.error("[GoogleProvider] API Error:", {
                message: errorMessage,
                model: params.model,
                status: err.status,
                code: err.code,
            });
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

        let response: GenerateContentResponse;
        try {
            response = await genAI.models.generateContent({
                model: modelToUse,
                contents,
                config,
            });
        } catch (error: unknown) {
            const err = error as Error & { status?: number; message?: string };
            console.error("[GoogleProvider] Image API Call Failed", error);
            // Handle error mapping similar to adapter
            if (err.status === 404 || err.message?.includes("not found")) {
                throw new Error(`Model unavailable (${modelToUse}). Please switch to a validated model (e.g., Gemini 3 Pro Image).`);
            }
            if (err.status === 429 || err.message?.includes("quota")) {
                throw new Error("Request limit exceeded or quota exhausted. Please try again later.");
            }
            if (err.status === 503 || err.message?.includes("overloaded")) {
                throw new Error("Gemini service is busy. Please try again later.");
            }
            if (err.status === 403) {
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
