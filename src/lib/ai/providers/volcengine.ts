import type { AIProvider, GenerateContentParams, UnifiedResponse, ImageGenerationInput, ImageGenerationOutput, VideoGenerationInput, ImageEditInput } from "./types";
import { getImageModelCapabilities, snapDurationUp } from "@/lib/modelCapabilities";
import { mapAspectRatioToResolution } from "@/lib/ai/resolutionResolver"; // Removed to prevent client-side bundling

const VOLCENGINE_API_BASE = "https://ark.cn-beijing.volces.com/api/v3";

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
        // Import debug logger once at function start
        const { debug } = await import('@/lib/cli/utils/logger').catch(() => ({ debug: () => { } }));

        const apiKey = process.env.VOLCENGINE_ARK_API_KEY;
        if (!apiKey) {
            throw new Error("VOLCENGINE_ARK_API_KEY is not set");
        }

        // Resolve default image model from ai.yaml + models.yaml first.
        // Keep providers.yaml default_model only as fallback for legacy/direct calls.
        const { getProvidersConfig, getEffectiveModel } = await import("@/lib/config/server");
        const { resolveModelProvider } = await import("@/lib/ai/modelRegistry");
        const volcengineImageConfig = getProvidersConfig().volcengine.image;
        const configuredImageModel = getEffectiveModel("image_generation");
        const resolvedConfiguredModel = resolveModelProvider(configuredImageModel);
        const DEFAULT_MODEL = resolvedConfiguredModel.providerId === "volcengine"
            ? resolvedConfiguredModel.realModelId
            : volcengineImageConfig.default_model;
        const DOUBAO_API_BASE = volcengineImageConfig.api_url; // Use URL from config for images

        const { prompt, referenceImages, aspectRatio, size } = input;

        // Resolve size using centralized resolution mapping
        // Priority: explicit size > model resolution map > fallback mapping
        const modelName = input.modelOverride || DEFAULT_MODEL;
        const targetSize = size ||
            mapAspectRatioToResolution(modelName, aspectRatio) ||
            this.mapAspectRatioToSize(aspectRatio);

        const requestBody: DoubaoImageRequest = {
            model: input.modelOverride || DEFAULT_MODEL,
            prompt,
            n: 1,
            size: targetSize,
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

                    // Check if it's likely already a base64 string (without data: prefix)
                    // This check must come BEFORE URL pattern checks because base64 strings
                    // can start with "/" (which is a valid base64 character)
                    if (isLikelyBase64(img.data)) {
                        const mimeType = img.mimeType || "image/png";
                        return `data:${mimeType};base64,${img.data}`;
                    }

                    // If it's a URL (starts with / or http), convert to base64
                    if (img.data.startsWith("/") || img.data.startsWith("http://") || img.data.startsWith("https://")) {
                        let base64: string | undefined;

                        if (img.data.startsWith("/")) {
                            // Public path - use loadPublicImageAsBase64
                            // loadPublicImageAsBase64 will log detailed error information including absolute path
                            base64 = await loadPublicImageAsBase64(img.data);

                            // If loading failed and we have label information, log the source entity
                            // (URL and path are already logged by loadPublicImageAsBase64 above)
                            if (!base64 && img.label) {
                                console.warn(`[VolcengineProvider] Image missing from entity: ${img.label}`);
                            }
                        } else {
                            // HTTP URL - fetch and convert
                            try {
                                const response = await fetch(img.data);
                                if (response.ok) {
                                    const arrayBuffer = await response.arrayBuffer();
                                    base64 = Buffer.from(arrayBuffer).toString("base64");
                                } else {
                                    console.error(`[VolcengineProvider] Failed to fetch image from URL: HTTP ${response.status} - ${img.data.substring(0, 100)}...`);
                                }
                            } catch (error) {
                                console.error(`[VolcengineProvider] Failed to fetch image from URL: ${img.data.substring(0, 100)}...`, error);
                            }
                        }

                        if (base64) {
                            const mimeType = img.mimeType || "image/png";
                            return `data:${mimeType};base64,${base64}`;
                        }

                        // URL conversion failed - skip this image instead of treating as base64
                        // For local paths, error details (including absolute path) are already logged by loadPublicImageAsBase64
                        // For HTTP URLs, error details are logged in the catch block above
                        // Only log a fallback warning for HTTP URLs that didn't log errors above
                        if (!img.data.startsWith("/") && !base64) {
                            console.warn(`[VolcengineProvider] Failed to convert image URL to base64. Skipping image (${img.data.length} chars)`);
                        }
                        return null;
                    }

                    // Assume it's already base64 (without data: prefix) - for shorter base64 strings
                    // that didn't match the isLikelyBase64 check
                    const mimeType = img.mimeType || "image/png";
                    return `data:${mimeType};base64,${img.data}`;
                })
            );

            // Filter out null values (failed conversions) and ensure all URIs are valid data URIs
            requestBody.image = imageDataUris.filter((uri): uri is string => uri !== null && uri.startsWith("data:"));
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
            console.error("[VolcengineProvider] Image API error:", response.status, errorText.slice(0, 1000));
            throw new Error(`Doubao API error: ${response.status} - ${errorText.slice(0, 1000)}`);
        }

        const result = await response.json() as DoubaoImageResponse;
        // Debug logging
        debug(`[VolcengineProvider] Received response from Doubao API. Keys: ${Object.keys(result).join(', ')}`);
        if (result.data) {
            debug(`[VolcengineProvider] Response data count: ${result.data.length}`);
            if (result.data.length > 0) {
                debug(`[VolcengineProvider] First item keys: ${Object.keys(result.data[0]).join(', ')}`);
            }
        }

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
        // Import debug logger once at function start
        const { debug } = await import('@/lib/cli/utils/logger').catch(() => ({ debug: () => { } }));

        const apiKey = process.env.VOLCENGINE_ARK_API_KEY;
        if (!apiKey) {
            throw new Error("VOLCENGINE_ARK_API_KEY is not set");
        }

        // Dynamic import to avoid client-side bundling
        const { getProvidersConfig } = await import("@/lib/config/server");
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

        debug(`[VolcengineProvider] Calling SeedEdit API with prompt: "${prompt}"`);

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
            console.error("[VolcengineProvider] SeedEdit API error:", response.status, errorText.slice(0, 1000));
            throw new Error(`SeedEdit API error: ${response.status} - ${errorText.slice(0, 1000)}`);
        }

        const result = await response.json() as DoubaoImageResponse;
        debug(`[VolcengineProvider] Received response from SeedEdit API. Keys: ${Object.keys(result).join(', ')}`);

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


    /**
     * Fallback resolution mapping (deprecated - prefer using resolution_map in models.yaml)
     * Returns a safe default resolution when model-specific mapping is not configured.
     */
    private mapAspectRatioToSize(aspectRatio?: string): string {
        console.warn(
            `[VolcengineProvider] Using fallback resolution for aspect ratio "${aspectRatio || 'default'}". ` +
            `Consider adding resolution_map to the model configuration in models.yaml for optimal results.`
        );
        // Return conservative 1:1 default that works for all models
        return "2048x2048";
    }

    async generateVideo(input: import("./types").VideoGenerationInput): Promise<import("./types").VideoGenerationOutput> {
        // Import debug logger
        const { debug, error: logError } = await import('@/lib/cli/utils/logger').catch(() => ({ debug: () => { }, error: () => { } }));

        // Dynamically import adapter to avoid circular deps if any
        const { createVolcengineAdapter } = await import('@/lib/video/adapters/volcengineAdapter').then(m => ({
            createVolcengineAdapter: () => new m.VolcengineAdapter()
        }));

        const adapter = createVolcengineAdapter();

        // Convert VideoGenerationInput to VideoShotSpec
        // This is a bridge between the new UnifiedAI types and the existing video adapter types
        const spec: import("@/types/shotSpec").VideoShotSpec = {
            id: 'temp-id',
            panelId: 'temp-panel-id',
            type: 'video',
            status: 'pending',
            inputs: {
                positivePrompt: input.prompt || "",
                ...(input.startFrame || input.image ? { startImage: input.startFrame || input.image } : {}),
                ...(input.endFrame ? { endImage: input.endFrame } : {}),
            },
            parameters: {
                model: (input.modelOverride || 'seedance-1-5-pro') as import("@/types/shotSpec").VideoModel,
                duration: input.duration || 5,
                aspectRatio: (input.aspectRatio || "16:9") as "16:9" | "9:16" | "1:1" | "4:3" | "3:4",
            },
            vendorParams: {
                style_preset: input.withAudio ? 'with_audio' : undefined
            }
        };

        debug(`[VolcengineProvider] generateVideo calling adapter with model: ${spec.parameters.model}`);

        const result = await adapter.generate(spec);

        if (!result.success || !result.taskId) {
            const errorMsg = result.error || "Unknown video generation error";
            logError(`[VolcengineProvider] Video generation failed: ${errorMsg}`);
            throw new Error(errorMsg);
        }

        return {
            taskId: result.taskId,
            mimeType: "video/mp4" // Expected output
        };
    }
}
