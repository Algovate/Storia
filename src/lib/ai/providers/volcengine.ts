

import { AIProvider, GenerateContentParams, UnifiedResponse, ImageGenerationInput, ImageGenerationOutput, ImageEditInput } from "./types";
import { getProvidersConfig } from "@/lib/config/server";

const VOLCENGINE_API_BASE = "https://ark.cn-beijing.volces.com/api/v3";

interface DoubaoImageRequest {
    model: string;
    prompt: string;
    n?: number;
    size?: string;
    response_format?: "url" | "b64_json";
    image?: string[];
    watermark?: boolean;
}

interface DoubaoImageResponse {
    created: number;
    data: Array<{
        url?: string;
        b64_json?: string;
    }>;
    error?: {
        message: string;
        code: string;
    };
}

export class VolcengineProvider implements AIProvider {
    id = "volcengine";

    async generateContent(params: GenerateContentParams): Promise<UnifiedResponse> {
        const apiKey = process.env.VOLCENGINE_ARK_API_KEY;
        if (!apiKey) {
            throw new Error("VOLCENGINE_ARK_API_KEY is not set");
        }

        const { model, contents, config } = params;

        const messages: any[] = [];
        let promptText = "";

        if (Array.isArray(contents)) {
            for (const content of contents) {
                if (typeof content === 'string') {
                    promptText += content;
                } else if (typeof content === 'object') {
                    if (content.parts && Array.isArray(content.parts)) {
                        content.parts.forEach((p: any) => {
                            if (p.text) promptText += p.text;
                        });
                    } else if (content.text) {
                        promptText += content.text;
                    }
                }
            }
        } else if (typeof contents === 'string') {
            promptText = contents;
        }

        messages.push({
            role: "user",
            content: promptText
        });

        if (config?.systemInstruction) {
            const sysText = typeof config.systemInstruction === 'string'
                ? config.systemInstruction
                : config.systemInstruction.parts?.[0]?.text;

            if (sysText) {
                messages.unshift({ role: "system", content: sysText });
            }
        }

        const requestBody = {
            model: model,
            messages: messages,
            stream: false,
            temperature: config?.temperature,
            max_tokens: config?.maxOutputTokens || 4096,
        };

        try {
            const response = await fetch(`${VOLCENGINE_API_BASE}/chat/completions`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${apiKey}`,
                },
                body: JSON.stringify(requestBody),
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Volcengine API Error (${response.status}): ${errorText}`);
            }

            const data = await response.json();
            const generatedText = data.choices?.[0]?.message?.content || "";

            return {
                text: generatedText,
                candidates: data.choices?.map((c: any) => ({
                    content: { parts: [{ text: c.message.content }] },
                    finishReason: c.finish_reason
                })),
                usageMetadata: {
                    promptTokenCount: data.usage?.prompt_tokens,
                    candidatesTokenCount: data.usage?.completion_tokens,
                    totalTokenCount: data.usage?.total_tokens
                },
                promptFeedback: null
            };

        } catch (error) {
            console.error("[VolcengineProvider] API Error:", error);
            throw error;
        }
    }

    async generateImage(input: ImageGenerationInput): Promise<ImageGenerationOutput> {
        const apiKey = process.env.VOLCENGINE_ARK_API_KEY;
        if (!apiKey) {
            throw new Error("VOLCENGINE_ARK_API_KEY is not set");
        }

        // Get default model from config if not provided
        const volcengineImageConfig = getProvidersConfig().volcengine.image;
        const DEFAULT_MODEL = volcengineImageConfig.default_model;
        const DOUBAO_API_BASE = volcengineImageConfig.api_url; // Use URL from config for images

        const { prompt, referenceImages, aspectRatio } = input;

        // Build request
        const requestBody: DoubaoImageRequest = {
            model: input.modelOverride || DEFAULT_MODEL,
            prompt,
            n: 1,
            size: this.mapAspectRatioToSize(aspectRatio),
            response_format: "b64_json",
            watermark: false,
        };

        if (referenceImages && referenceImages.length > 0) {
            // Convert reference images to base64 data URIs
            const { loadPublicImageAsBase64 } = await import("@/lib/image/operations");
            const imageDataUris = await Promise.all(
                referenceImages.map(async (img) => {
                    // If already a data URI, return as-is
                    if (img.data.startsWith("data:")) {
                        return img.data;
                    }
                    
                    // If it's a URL (starts with / or http), convert to base64
                    if (img.data.startsWith("/") || img.data.startsWith("http://") || img.data.startsWith("https://")) {
                        let base64: string | undefined;
                        
                        if (img.data.startsWith("/")) {
                            // Public path - use loadPublicImageAsBase64
                            base64 = await loadPublicImageAsBase64(img.data);
                        } else {
                            // HTTP URL - fetch and convert
                            try {
                                const response = await fetch(img.data);
                                if (response.ok) {
                                    const arrayBuffer = await response.arrayBuffer();
                                    base64 = Buffer.from(arrayBuffer).toString("base64");
                                }
                            } catch (error) {
                                console.error(`[VolcengineProvider] Failed to fetch image from URL: ${img.data}`, error);
                            }
                        }
                        
                        if (base64) {
                            const mimeType = img.mimeType || "image/png";
                            return `data:${mimeType};base64,${base64}`;
                        }
                        
                        // Fallback: return as-is (will likely fail, but preserves original behavior)
                        console.warn(`[VolcengineProvider] Failed to convert image URL to base64: ${img.data}`);
                        const mimeType = img.mimeType || "image/png";
                        return `data:${mimeType};base64,${img.data}`;
                    }
                    
                    // Assume it's already base64 (without data: prefix)
                    const mimeType = img.mimeType || "image/png";
                    return `data:${mimeType};base64,${img.data}`;
                })
            );
            
            requestBody.image = imageDataUris.filter(uri => uri && uri.startsWith("data:"));
        }

        const apiUrl = `${DOUBAO_API_BASE}/api/v3/images/generations`;
        let response: Response;
        
        try {
            response = await fetch(apiUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${apiKey}`,
                },
                body: JSON.stringify(requestBody),
            });
        } catch (error: any) {
            // Network-level errors (connection refused, timeout, DNS failure, etc.)
            const errorMessage = error?.message || String(error);
            const errorCode = error?.code || error?.errno || 'UNKNOWN';
            console.error("[VolcengineProvider] Network error during image generation:", {
                url: apiUrl,
                error: errorMessage,
                code: errorCode,
                proxy: process.env.HTTPS_PROXY || process.env.HTTP_PROXY || 'none',
            });
            
            // Provide more helpful error messages
            if (errorMessage.includes('ECONNREFUSED') || errorCode === 'ECONNREFUSED') {
                throw new Error(`Connection refused to ${apiUrl}. Check network connectivity and proxy settings.`);
            }
            if (errorMessage.includes('ETIMEDOUT') || errorMessage.includes('timeout') || errorCode === 'ETIMEDOUT') {
                throw new Error(`Request timeout to ${apiUrl}. The server may be slow or unreachable.`);
            }
            if (errorMessage.includes('ENOTFOUND') || errorCode === 'ENOTFOUND') {
                throw new Error(`DNS resolution failed for ${apiUrl}. Check your network connection.`);
            }
            if (errorMessage.includes('ECONNRESET') || errorCode === 'ECONNRESET') {
                throw new Error(`Connection reset by server at ${apiUrl}. The server may be overloaded.`);
            }
            
            throw new Error(`Network error during image generation: ${errorMessage} (code: ${errorCode}). URL: ${apiUrl}`);
        }

        if (!response.ok) {
            const errorText = await response.text();
            console.error("[VolcengineProvider] Image API error:", response.status, errorText);
            throw new Error(`Doubao API error: ${response.status} - ${errorText}`);
        }

        const result = await response.json() as DoubaoImageResponse;

        if (result.error) {
            throw new Error(`Doubao API error: ${result.error.code} - ${result.error.message}`);
        }

        if (!result.data || result.data.length === 0) {
            throw new Error("No image generated in Doubao response");
        }

        const imageData = result.data[0];

        if (imageData.b64_json) {
            return {
                imageData: imageData.b64_json,
                mimeType: "image/png",
            };
        }

        if (imageData.url) {
            const imageResponse = await fetch(imageData.url);
            if (!imageResponse.ok) {
                throw new Error(`Failed to fetch generated image from URL: ${imageData.url}`);
            }
            const arrayBuffer = await imageResponse.arrayBuffer();
            const base64 = Buffer.from(arrayBuffer).toString("base64");
            const contentType = imageResponse.headers.get("content-type") || "image/png";

            return {
                imageData: base64,
                mimeType: contentType,
            };
        }

        throw new Error("No image data or URL in Doubao response");
    }

    async editImage(input: ImageEditInput): Promise<ImageGenerationOutput> {
        const apiKey = process.env.VOLCENGINE_ARK_API_KEY;
        if (!apiKey) {
            throw new Error("VOLCENGINE_ARK_API_KEY is not set");
        }

        const volcengineImageConfig = getProvidersConfig().volcengine.image;
        const DOUBAO_API_BASE = volcengineImageConfig.api_url;

        const { sourceImage, prompt, guidanceScale, size } = input;

        // Prepare source image in data URL format
        let imageDataUrl = sourceImage;
        if (!sourceImage.startsWith("data:")) {
            imageDataUrl = `data:image/png;base64,${sourceImage}`;
        }

        // Build request for SeedEdit API
        const requestBody = {
            model: input.modelOverride || "doubao-seededit-3-0-i2i-250628",
            image: imageDataUrl,
            prompt,
            size: size || "adaptive",
            guidance_scale: guidanceScale || 5.5,
            watermark: true,
            response_format: "b64_json"
        };

        console.log(`[VolcengineProvider] Calling SeedEdit API with prompt: "${prompt}"`);

        const response = await fetch(`${DOUBAO_API_BASE}/api/v3/images/generations`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${apiKey}`,
            },
            body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error("[VolcengineProvider] SeedEdit API error:", response.status, errorText);
            throw new Error(`SeedEdit API error: ${response.status} - ${errorText}`);
        }

        const result = await response.json() as DoubaoImageResponse;

        if (result.error) {
            throw new Error(`SeedEdit API error: ${result.error.code} - ${result.error.message}`);
        }

        if (!result.data || result.data.length === 0) {
            throw new Error("No edited image generated in SeedEdit response");
        }

        const imageData = result.data[0];

        if (imageData.b64_json) {
            return {
                imageData: imageData.b64_json,
                mimeType: "image/png",
            };
        }

        if (imageData.url) {
            const imageResponse = await fetch(imageData.url);
            if (!imageResponse.ok) {
                throw new Error(`Failed to fetch edited image from URL: ${imageData.url}`);
            }
            const arrayBuffer = await imageResponse.arrayBuffer();
            const base64 = Buffer.from(arrayBuffer).toString("base64");
            const contentType = imageResponse.headers.get("content-type") || "image/png";

            return {
                imageData: base64,
                mimeType: contentType,
            };
        }

        throw new Error("No image data or URL in SeedEdit response");
    }

    private mapAspectRatioToSize(aspectRatio?: string): string {
        const volcengineImageConfig = getProvidersConfig().volcengine.image;
        const resolutionMap = volcengineImageConfig.resolution_map || {};

        // Use config-based mapping with fallback to old values
        const configSize = resolutionMap[aspectRatio || "1:1"];
        if (configSize) {
            return configSize;
        }

        // Fallback for backward compatibility (shouldn't happen with proper config)
        switch (aspectRatio) {
            case "16:9":
                return "1024x576";
            case "9:16":
                return "576x1024";
            case "4:3":
                return "1024x768";
            case "3:4":
                return "768x1024";
            case "1:1":
            default:
                return "1024x1024";
        }
    }
}
