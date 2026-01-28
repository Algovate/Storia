/**
 * Alibaba Cloud AI Provider
 * 
 * Supports Qwen text models and Qwen3-TTS-Flash
 */

import { compressImage } from "@/lib/image/compression";
import { AIProvider, GenerateContentParams, UnifiedResponse, ImageGenerationInput, ImageGenerationOutput, VideoGenerationInput, VideoGenerationOutput } from "./types";
import type {
    QwenMessage,
    QwenRequest,
    QwenResponse,
    QwenTTSParams,
    QwenTTSResponse,
    QwenTTSApiResponse,
    AlibabaTextConfig,
    AlibabaTTSConfig,
    AlibabaImageConfig,
    WanImageRequest,
    WanImageResponse,
    WanVideoRequest,
    WanAsyncResponse,
    WanTaskResult,
    WanMultimodalRequest,
    WanMultimodalResponse,
} from "./alibaba/types";
import { WanTaskStatus } from "./alibaba/types";

export class AlibabaProvider implements AIProvider {
    id = "alibaba";
    private apiKey: string;
    private textConfig!: AlibabaTextConfig;
    private ttsConfig!: AlibabaTTSConfig | null;
    private imageConfig!: AlibabaImageConfig | null;

    constructor(apiKey?: string) {
        this.apiKey = apiKey || process.env.ALIBABA_API_KEY || "";
        this.loadConfig();
    }

    /**
     * Load configuration from providers.yaml
     */
    private async loadConfigAsync(): Promise<void> {
        try {
            const { getProvidersConfig } = await import("@/lib/config/server");
            const providersConfig = getProvidersConfig();

            this.textConfig = providersConfig.alibaba?.text || {
                api_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
                models: {},
                default_model: "qwen-plus",
                default_temperature: 0.7,
                default_max_tokens: 4096,
            };

            this.ttsConfig = providersConfig.alibaba?.tts || null;
            this.imageConfig = providersConfig.alibaba?.image || null;
        } catch (error) {
            // Fallback to defaults
            this.textConfig = {
                api_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
                models: {},
                default_model: "qwen-plus",
                default_temperature: 0.7,
                default_max_tokens: 4096
            };
            this.ttsConfig = null;
            this.imageConfig = null;
        }
    }

    /**
     * Load configuration from providers.yaml (sync fallback)
     */
    private loadConfig(): void {
        try {
            // Use require only in Node.js context
            if (typeof window === "undefined") {
                // eslint-disable-next-line @typescript-eslint/no-require-imports
                const { getProvidersConfig } = require("@/lib/config/server");
                const providersConfig = getProvidersConfig();

                this.textConfig = providersConfig.alibaba?.text || {
                    api_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
                    models: {},
                    default_model: "qwen-plus",
                    default_temperature: 0.7,
                    default_max_tokens: 4096,
                };

                this.ttsConfig = providersConfig.alibaba?.tts || null;
                this.imageConfig = providersConfig.alibaba?.image || null;
                return;
            }
        } catch (error) {
            // Fall through to defaults
        }

        // Fallback to defaults
        this.textConfig = {
            api_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
            models: {},
            default_model: "qwen-plus",
            default_temperature: 0.7,
            default_max_tokens: 4096
        };
        this.ttsConfig = null;
        this.imageConfig = null;
    }

    // ========================================================================
    // Text Generation
    // ========================================================================

    async generateContent(params: GenerateContentParams): Promise<UnifiedResponse> {
        if (!this.apiKey) {
            throw new Error("Alibaba API Key is required. Set ALIBABA_API_KEY environment variable.");
        }

        try {
            const messages = this.convertToQwenMessages(params.contents);

            const requestBody: QwenRequest = {
                model: params.model,
                messages,
                temperature: params.config?.temperature || 0.7,
                max_tokens: params.config?.maxOutputTokens || 4096,
                stream: false,
            };

            const response = await fetch(`${this.textConfig.api_url}/chat/completions`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${this.apiKey}`,
                },
                body: JSON.stringify(requestBody),
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Alibaba API Error: ${response.status} - ${errorText}`);
            }

            const data: QwenResponse = await response.json();

            return {
                text: data.choices[0]?.message?.content || "",
                candidates: data.choices.map(choice => ({
                    content: { parts: [{ text: choice.message.content }] },
                    finishReason: choice.finish_reason,
                })),
                usageMetadata: {
                    promptTokenCount: data.usage.prompt_tokens,
                    candidatesTokenCount: data.usage.completion_tokens,
                    totalTokenCount: data.usage.total_tokens,
                },
            };
        } catch (error) {
            console.error("[AlibabaProvider] generateContent Error:", error);
            throw error;
        }
    }

    private convertToQwenMessages(contents: any[]): QwenMessage[] {
        const messages: QwenMessage[] = [];

        for (const content of contents) {
            let parts: any[] = [];
            let role: string | undefined;

            // Handle two formats:
            // 1. { role?: string, parts: ContentPart[] } - Google format
            // 2. ContentPart[] - Direct parts array (from buildContentArray)
            if (content.parts) {
                // Format 1: { role, parts: [...] }
                parts = content.parts;
                role = content.role;
            } else if (content.text || content.inlineData) {
                // Format 2: Direct ContentPart (from buildContentArray)
                parts = [content];
                role = undefined; // Will default to "user"
            } else {
                // Skip invalid content
                continue;
            }

            const textParts = parts
                .filter((part: any) => typeof part === "string" || part.text)
                .map((part: any) => (typeof part === "string" ? part : part.text));

            if (textParts.length === 0) continue;

            const finalRole = role === "model" ? "assistant" : (role || "user");
            messages.push({
                role: finalRole as "system" | "user" | "assistant",
                content: textParts.join("\n"),
            });
        }

        // If no messages were created, ensure at least one user message
        if (messages.length === 0) {
            throw new Error("No valid text content found in messages array");
        }

        return messages;
    }

    // ========================================================================
    // Text-to-Speech
    // ========================================================================

    async synthesizeSpeech(params: QwenTTSParams): Promise<QwenTTSResponse> {
        if (!this.apiKey) {
            throw new Error("Alibaba API Key is required. Set ALIBABA_API_KEY environment variable.");
        }

        const ttsUrl = "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation";
        const format = params.format || this.ttsConfig?.default_format || "mp3";

        const requestBody = {
            model: params.model,
            input: {
                text: params.text,
            },
            parameters: {
                voice: params.voice || "zhixiaobai",
                format: format,
                sample_rate: this.ttsConfig?.default_sample_rate || 24000,
                ...(params.speed && { speed: params.speed }),
                ...(params.pitch && { pitch: params.pitch }),
                ...(params.volume && { volume: params.volume }),
            },
        };

        try {
            const response = await fetch(ttsUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${this.apiKey}`,
                },
                body: JSON.stringify(requestBody),
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`TTS API Error: ${response.status} - ${errorText}`);
            }

            const data: QwenTTSApiResponse = await response.json();

            // Get audio URL from sync mode response
            const audioUrl = data.output?.audio?.url;

            if (!audioUrl) {
                throw new Error("No audio URL returned from API");
            }

            // Download audio
            const audioResponse = await fetch(audioUrl);
            if (!audioResponse.ok) {
                throw new Error(`Audio download failed: ${audioResponse.status}`);
            }

            const arrayBuffer = await audioResponse.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);

            return {
                audio: buffer,
                format: format,
            };
        } catch (error) {
            console.error("[AlibabaProvider] synthesizeSpeech Error:", error);
            throw error;
        }
    }

    // ========================================================================
    // Image Generation (Wan 2.1)
    // ========================================================================

    // ========================================================================
    // Image Generation (Wan)
    // ========================================================================

    async generateImage(input: ImageGenerationInput): Promise<ImageGenerationOutput> {
        if (!this.apiKey) {
            throw new Error("Alibaba API Key is required. Set ALIBABA_API_KEY environment variable.");
        }

        const model = input.modelOverride || "wan2.1-t2i-turbo";

        // Handle Wan 2.6 T2I (Multimodal Endpoint)
        if (model === "wan2.6-t2i") {
            return this.generateImageWanMultimodal(input, model);
        }

        // ============================================
        // Legacy/Generic Wan 2.1 Logic (Async)
        // ============================================

        return this.generateImageWanStandard(input, model);
    }

    private async generateImageWanMultimodal(input: ImageGenerationInput, model: string): Promise<ImageGenerationOutput> {
        const apiUrl = "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation";

        const headers = {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${this.apiKey}`,
        };

        const requestBody: WanMultimodalRequest = {
            model: model,
            input: {
                messages: [
                    {
                        role: "user",
                        content: [
                            { text: input.prompt }
                        ]
                    }
                ]
            },
            parameters: {
                size: "1024*1024", // Default 1024x1024
                n: 1
            }
        };

        // Map resolution
        this.mapResolutionToWanSize(input, requestBody.parameters);

        try {
            const response = await fetch(apiUrl, {
                method: "POST",
                headers: headers,
                body: JSON.stringify(requestBody),
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Alibaba Image API Error: ${response.status} - ${errorText}`);
            }

            const data: WanMultimodalResponse = await response.json();

            // Extract image URL from multimodal response
            if (data.output.choices && data.output.choices.length > 0 && data.output.choices[0].message.content.length > 0) {
                const imageContent = data.output.choices[0].message.content.find(c => c.type === "image");
                if (imageContent && imageContent.image) {
                    const imageUrl = imageContent.image;
                    console.log(`[AlibabaProvider] Downloading image from: ${imageUrl}`);

                    const imgResponse = await fetch(imageUrl);
                    if (!imgResponse.ok) {
                        throw new Error(`Failed to download image from Alibaba: ${imgResponse.statusText}`);
                    }

                    const arrayBuffer = await imgResponse.arrayBuffer();
                    const base64 = Buffer.from(arrayBuffer).toString("base64");

                    return {
                        imageData: base64,
                        mimeType: "image/png"
                    };
                }
            }
            throw new Error("No image found in Wan 2.6 response");

        } catch (error) {
            console.error("[AlibabaProvider] generateImage (Wan2.6) Error:", error);
            throw error;
        }
    }

    private async generateImageWanStandard(input: ImageGenerationInput, model: string): Promise<ImageGenerationOutput> {
        const apiUrl = "https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis";

        const headers = {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${this.apiKey}`,
            "X-DashScope-Async": "enable",
        };

        const requestBody: WanImageRequest = {
            model: model,
            input: {
                prompt: input.prompt,
            },
            parameters: {
                size: "1024*1024",
                n: 1,
            },
        };

        // Map resolution: priority is size > resolution_map > aspectRatio > default
        if (input.size) {
            // Use explicit size (from model default_resolution or user input)
            requestBody.parameters.size = input.size.replace("x", "*");
        } else {
            // Use mapResolutionToWanSize helper for consistent logic
            this.mapResolutionToWanSize(input, requestBody.parameters);
        }

        try {
            const response = await fetch(apiUrl, {
                method: "POST",
                headers: headers,
                body: JSON.stringify(requestBody),
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Alibaba Image API Error: ${response.status} - ${errorText}`);
            }

            const data: WanAsyncResponse = await response.json();
            const taskId = data.output.task_id;

            // Poll for results
            return await this.pollForTaskResult(taskId, "image");

        } catch (error) {
            console.error("[AlibabaProvider] generateImage Error:", error);
            throw error;
        }
    }


    // ========================================================================
    // Video Generation (Wan 2.6 I2V)
    // ========================================================================

    async generateVideo(input: VideoGenerationInput): Promise<VideoGenerationOutput> {
        if (!this.apiKey) {
            throw new Error("Alibaba API Key is required.");
        }

        const apiUrl = "https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis";
        const model = input.modelOverride || "wan2.6-i2v";

        const headers = {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${this.apiKey}`,
            "X-DashScope-Async": "enable",
        };

        // Check if this is a text-to-video model (wan2.6-t2v) or image-to-video model (wan2.6-i2v)
        const isTextToVideo = model === "wan2.6-t2v";

        // For wan2.6-i2v, img_url is required (it's an image-to-video model)
        // For wan2.6-t2v, img_url is optional (it's a text-to-video model)
        // Note: characterReference is a video URL (角色视频参考), not an image, so it should not be used as img_url
        // Priority: startFrame > image
        let imgUrl: string | undefined = input.startFrame || input.image;

        if (!isTextToVideo && !imgUrl) {
            throw new Error("wan2.6-i2v 需要输入首帧图像（起始帧或参考图）。角色视频参考为视频 URL，不可用作图像输入。");
        }

        // Alibaba expects img_url as URL or full data URL (data:image/...;base64,...). If we received raw base64, prepend prefix.
        if (imgUrl && !imgUrl.startsWith("data:") && !imgUrl.startsWith("http://") && !imgUrl.startsWith("https://")) {
            imgUrl = `data:image/png;base64,${imgUrl}`;
        }

        // Compress base64/data-URL images to avoid "InvalidParameter.DataInspection: exceeds allowable length".
        // Use http(s) URLs as-is; only compress inline image data.
        if (imgUrl && imgUrl.startsWith("data:")) {
            try {
                const buf = await compressImage(imgUrl, {
                    maxDimension: 1280,
                    quality: 85,
                    format: "jpeg",
                });
                imgUrl = `data:image/jpeg;base64,${buf.toString("base64")}`;
            } catch (e) {
                console.warn("[AlibabaProvider] Failed to compress start-frame image, using original:", e);
            }
        }

        const duration = input.duration ?? 5;
        const resolution = input.resolution === "1080p" ? "1080P" : "720P";

        const requestBody: WanVideoRequest = {
            model: model,
            input: {
                prompt: input.prompt ?? "",
                ...(imgUrl ? { img_url: imgUrl } : {}),
            },
            parameters: {
                resolution,
                duration,
                prompt_extend: true,
                watermark: false,
            },
        };

        if (input.characterReference) {
            console.log(`[AlibabaProvider] Character video reference provided but not yet implemented for ${model}`);
        }

        // Prepare debug info
        const debugInfo: { provider: string; request: Record<string, unknown>; response?: Record<string, unknown> } = {
            provider: "alibaba",
            request: {
                url: apiUrl,
                method: "POST",
                headers: {
                    ...headers,
                    Authorization: headers.Authorization ? "Bearer ***" : undefined, // Hide API key
                },
                body: requestBody,
            },
        };

        try {
            // Increase connection timeout to 60 seconds to handle slow SSL handshakes
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 seconds

            const response = await fetch(apiUrl, {
                method: "POST",
                headers: headers,
                body: JSON.stringify(requestBody),
                signal: controller.signal,
            });

            clearTimeout(timeoutId);

            const responseText = await response.text();
            let responseData: unknown = null;
            try {
                responseData = JSON.parse(responseText);
            } catch {
                responseData = responseText;
            }

            // Add response to debug info
            debugInfo.response = {
                status: response.status,
                statusText: response.statusText,
                ok: response.ok,
                data: responseData,
            };

            if (!response.ok) {
                let parsed: { code?: string; message?: string } | null = null;
                try {
                    parsed = typeof responseData === 'object' && responseData !== null
                        ? responseData as { code?: string; message?: string }
                        : null;
                } catch {
                    /* ignore */
                }
                if (parsed?.code === "InvalidParameter.DataInspection" && /exceeds.*allowable.*length/i.test(parsed?.message ?? "")) {
                    const error = new Error(
                        "首帧图像过大，超出内容审核长度限制。请使用更小的图片（建议 < 2MB）或可访问的图片 URL。"
                    ) as Error & { debug?: typeof debugInfo };
                    error.debug = debugInfo;
                    throw error;
                }
                const error = new Error(`Alibaba Video API Error: ${response.status} - ${responseText}`) as Error & { debug?: typeof debugInfo };
                error.debug = debugInfo;
                throw error;
            }

            const data: WanAsyncResponse = responseData as WanAsyncResponse;
            const taskId = data.output.task_id;

            const result = await this.pollForTaskResult(taskId, "video");

            // Add debug information: AI provider request/response
            return {
                ...result,
                debug: debugInfo,
            };

        } catch (error) {
            console.error("[AlibabaProvider] generateVideo Error:", error);

            // Provide more specific error messages for common network issues
            if (error instanceof Error) {
                const errorMessage = error.message.toLowerCase();

                // Check for timeout/connection errors
                if (errorMessage.includes('abort') || errorMessage.includes('timeout')) {
                    const timeoutError = new Error(
                        '连接阿里云 API 超时。这可能是由于网络问题、防火墙阻止或 SSL 握手失败。' +
                        '\n\n建议检查：\n1. 网络连接是否正常\n2. 是否使用了 VPN 或代理\n3. 防火墙设置是否阻止了 HTTPS 连接'
                    ) as Error & { debug?: typeof debugInfo; originalError?: Error };
                    timeoutError.debug = debugInfo;
                    timeoutError.originalError = error;
                    throw timeoutError;
                }

                if (errorMessage.includes('fetch failed') || errorMessage.includes('econnrefused') || errorMessage.includes('ssl')) {
                    const connectionError = new Error(
                        '无法连接到阿里云 API (dashscope.aliyuncs.com)。' +
                        '\n\n可能的原因：\n1. SSL 握手失败（可能是网络拦截或代理问题）\n2. DNS 解析异常\n3. 防火墙或网络策略阻止连接' +
                        '\n\n原始错误: ' + error.message
                    ) as Error & { debug?: typeof debugInfo; originalError?: Error };
                    connectionError.debug = debugInfo;
                    connectionError.originalError = error;
                    throw connectionError;
                }
            }

            throw error;
        }
    }

    // ========================================================================
    // Helper Methods
    // ========================================================================

    private mapResolutionToWanSize(input: ImageGenerationInput, parameters: any) {
        // Priority 1: Use explicit size if provided (from model default_resolution or user input)
        if (input.size) {
            // Convert "1920x1920" format to "1920*1920" format for Alibaba API
            parameters.size = input.size.replace("x", "*");
            return;
        }

        // Priority 2: Try to get from config resolution_map based on aspectRatio
        const resolutionMap = this.imageConfig?.resolution_map;
        if (resolutionMap && input.aspectRatio) {
            const mappedSize = resolutionMap[input.aspectRatio];
            if (mappedSize) {
                console.log(`[AlibabaProvider] Using configured size for ${input.aspectRatio}: ${mappedSize}`);
                parameters.size = mappedSize;
                return;
            }
        }

        // Priority 3: Fallback to hardcoded defaults (legacy)
        if (input.aspectRatio) {
            if (input.aspectRatio === "16:9") parameters.size = "1280*720";
            else if (input.aspectRatio === "9:16") parameters.size = "720*1280";
            else if (input.aspectRatio === "1:1") parameters.size = "1024*1024";
            else if (input.aspectRatio === "4:3") parameters.size = "1024*768";
            else if (input.aspectRatio === "3:4") parameters.size = "768*1024";
        } else if (input.resolution) {
            // Try to match "1024x1024" -> "1024*1024"
            parameters.size = input.resolution.replace("x", "*");
        }
    }

    private async pollForTaskResult(taskId: string, type: "image" | "video"): Promise<any> {
        const pollUrl = `https://dashscope.aliyuncs.com/api/v1/tasks/${taskId}`;
        const maxRetries = type === "video" ? 120 : 60;
        const delayMs = type === "video" ? 2000 : 1000;

        for (let i = 0; i < maxRetries; i++) {
            await new Promise(resolve => setTimeout(resolve, delayMs));

            const response = await fetch(pollUrl, {
                headers: {
                    "Authorization": `Bearer ${this.apiKey}`,
                },
            });

            if (!response.ok) {
                console.warn(`[AlibabaProvider] Poll failed: ${response.status}`);
                continue;
            }

            const data: WanTaskResult = await response.json();
            const status = data.output.task_status;

            if (status === WanTaskStatus.SUCCEEDED) {
                if (type === "video") {
                    if (data.output.video_url) {
                        return { videoData: data.output.video_url, mimeType: "video/mp4" };
                    }
                    if (data.output.results && data.output.results.length > 0) {
                        return { videoData: data.output.results[0].url, mimeType: "video/mp4" };
                    }
                } else {
                    if (data.output.results && data.output.results.length > 0) {
                        const imageUrl = data.output.results[0].url;
                        console.log(`[AlibabaProvider] Downloading image results from: ${imageUrl}`);

                        const imgResponse = await fetch(imageUrl);
                        if (!imgResponse.ok) {
                            throw new Error(`Failed to download result image: ${imgResponse.statusText}`);
                        }

                        const arrayBuffer = await imgResponse.arrayBuffer();
                        const base64 = Buffer.from(arrayBuffer).toString("base64");

                        return { imageData: base64, mimeType: "image/png" };
                    }
                }
                throw new Error("Task succeeded but no results returned");
            } else if (status === WanTaskStatus.FAILED) {
                console.error(`[AlibabaProvider] ${type} Task Failed:`, JSON.stringify(data, null, 2));
                const errMsg = (data.output as { message?: string }).message ?? (data.output as { error_message?: string }).error_message ?? `${type} generation failed: Unknown error`;
                throw new Error(errMsg);
            }
        }

        throw new Error(`${type} generation timed out`);
    }
}
