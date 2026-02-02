

import { AIProvider, GenerateContentParams, UnifiedResponse, VideoGenerationInput, VideoGenerationOutput, ImageGenerationInput, ImageGenerationOutput } from "./types";
import { getProvidersConfig } from "@/lib/config/loader";

interface ApimartImageConfig {
    api_url: string;
    api_key?: string;
    models?: Record<string, {
        name: string;
        max_reference_images?: number;
        supported_sizes?: string[];
    }>;
}

interface ApimartImageRequest {
    model: string;
    prompt: string;
    size?: string;
    resolution?: string;
    n?: number;
    image_urls?: string[];
    mask_url?: string;
}

interface ApimartImageResponse {
    code: number;
    data: Array<{
        status: string;
        task_id: string;
    }>;
}

interface ApimartTaskResponse {
    id: string;
    status: "pending" | "processing" | "completed" | "failed" | "cancelled";
    progress?: number;
    result?: {
        images?: Array<{ url: string[] } | string>;
        videos?: string[];
    };
    error?: {
        code: string;
        message: string;
    };
    created?: string;
    completed?: string;
}

interface ApimartTaskStatusResponse {
    code: number;
    data: ApimartTaskResponse;
}

export interface ApimartCheckStatusResult {
    status: "pending" | "processing" | "completed" | "failed";
    progress?: number;
    imageData?: string;
    mimeType?: string;
    error?: string;
}

export class ApimartProvider implements AIProvider {
    id = "apimart";
    private imageConfig!: ApimartImageConfig;

    constructor() {
        this.loadImageConfig();
    }

    private loadImageConfig(): void {
        try {
            // Use require only in Node.js context
            if (typeof window === "undefined") {
                const providersConfig = getProvidersConfig();

                this.imageConfig = providersConfig.apimart_image || {
                    api_url: "https://api.apimart.ai/v1/images/generations",
                    models: {
                        "gpt-4o-image": {
                            name: "GPT-4o Image",
                            max_reference_images: 5,
                            supported_sizes: ["1:1", "2:3", "3:2"]
                        }
                    }
                };
                return;
            }
        } catch (error) {
            // Fall through to defaults
        }

        // Fallback to defaults
        this.imageConfig = {
            api_url: "https://api.apimart.ai/v1/images/generations",
            models: {
                "gpt-4o-image": {
                    name: "GPT-4o Image",
                    max_reference_images: 5,
                    supported_sizes: ["1:1", "2:3", "3:2"]
                }
            }
        };
    }

    async generateContent(params: GenerateContentParams): Promise<UnifiedResponse> {
        const apiKey = process.env.APIMART_API_KEY;
        if (!apiKey) {
            throw new Error("Apimart API Key is required. Set APIMART_API_KEY environment variable.");
        }

        const model = params.modelOverride || "gpt-5-mini";

        // Transform contents (Gemini format) to messages (OpenAI format)
        let messages: Array<{ role: string; content: string }>;

        if (params.messages) {
            // Already in OpenAI format
            messages = params.messages;
        } else if (params.contents && Array.isArray(params.contents) && params.contents.length > 0) {
            // Transform from Gemini format: [{ role, parts: [{ text }] }] -> [{ role, content }]
            messages = params.contents.map((content: any) => {
                const role = content.role || "user";
                const parts = content.parts || [];
                // Join all text parts into a single content string
                const textContent = parts
                    .filter((part: any) => part.text)
                    .map((part: any) => part.text)
                    .join("\n");
                return { role, content: textContent };
            }).filter((msg: any) => msg.content); // Filter out empty messages
        } else if (params.prompt) {
            // Fallback to simple prompt
            messages = [{ role: "user", content: params.prompt }];
        } else {
            throw new Error("No valid input provided: requires messages, contents, or prompt");
        }

        // Add system instruction from config if provided
        if (params.config?.systemInstruction) {
            const hasSystem = messages.some(m => m.role === "system");
            if (!hasSystem) {
                messages.unshift({ role: "system", content: params.config.systemInstruction });
            }
        }

        // Ensure system prompt is added if provided separately
        if (params.systemPrompt) {
            const hasSystem = messages.some(m => m.role === "system");
            if (!hasSystem) {
                messages.unshift({ role: "system", content: params.systemPrompt });
            }
        }

        try {
            const response = await fetch("https://api.apimart.ai/v1/chat/completions", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${apiKey}`,
                },
                body: JSON.stringify({
                    model: model,
                    messages: messages,
                    max_tokens: params.maxTokens || 2048,
                    temperature: params.temperature ?? 1.0,
                    stream: false
                }),
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Apimart Text API Error: ${response.status} - ${errorText}`);
            }

            const data = await response.json();
            const content = data.choices?.[0]?.message?.content || "";

            return {
                text: content, // Required by UnifiedResponse
                content: content,
                model: model,
                provider: "apimart",
                usage: {
                    promptTokens: data.usage?.prompt_tokens,
                    completionTokens: data.usage?.completion_tokens,
                    totalTokens: data.usage?.total_tokens
                }
            };
        } catch (error) {
            console.error("[ApimartProvider] generateContent Error:", error);
            throw error;
        }
    }

    async generateImage(input: ImageGenerationInput): Promise<ImageGenerationOutput> {
        const apiKey = process.env.APIMART_API_KEY;
        if (!apiKey) {
            throw new Error("Apimart API Key is required. Set APIMART_API_KEY environment variable.");
        }

        const model = input.modelOverride || "gpt-4o-image";

        // Build request
        const requestBody: ApimartImageRequest = {
            model: model,
            prompt: input.prompt,
            n: 1, // Generate single image
        };

        // Map aspect ratio to size
        if (input.aspectRatio) {
            requestBody.size = this.mapAspectRatioToSize(input.aspectRatio, model);
        } else if (input.size) {
            // Use direct size format (already in ratio format like "1:1")
            requestBody.size = input.size;
        }

        // Add resolution if provided (for Seedream models)
        if (input.resolution) {
            requestBody.resolution = input.resolution;
        }

        // Add reference images if provided
        if (input.referenceImages && input.referenceImages.length > 0) {
            const max = this.imageConfig.models?.[model]?.max_reference_images || 5;
            requestBody.image_urls = input.referenceImages
                .slice(0, max)
                .map(ref => {
                    // Handle base64 data
                    if (ref.data.startsWith("data:")) {
                        return ref.data;
                    } else if (ref.data.startsWith("http://") || ref.data.startsWith("https://")) {
                        return ref.data;
                    } else {
                        // Raw base64, add data URI prefix
                        const mimeType = ref.mimeType || "image/png";
                        return `data:${mimeType};base64,${ref.data}`;
                    }
                });
        }

        try {
            // Concise logging
            const refCount = requestBody.image_urls?.length || 0;
            const promptPreview = requestBody.prompt.length > 50
                ? requestBody.prompt.substring(0, 50).replace(/\n/g, ' ') + "..."
                : requestBody.prompt.replace(/\n/g, ' ');

            console.log(`[ApimartProvider] Generating image: model=${requestBody.model}, size=${requestBody.size || 'default'}, references=${refCount}, prompt="${promptPreview}"`);

            // Submit generation request
            const response = await fetch(this.imageConfig.api_url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${apiKey}`,
                },
                body: JSON.stringify(requestBody),
            });

            if (!response.ok) {
                const errorText = await response.text();
                // Check for balance error
                if (errorText.includes('balance') || response.status === 402) {
                    throw new Error("Apimart余额不足，请充值后重试");
                }
                throw new Error(`Apimart Image API Error: ${response.status} - ${errorText}`);
            }

            const data: ApimartImageResponse = await response.json();

            if (!data.data || data.data.length === 0) {
                throw new Error("No task ID returned from Apimart");
            }

            const taskId = data.data[0].task_id;

            // Poll for completion to support sync workflows
            return await this.pollForImageCompletion(taskId);

        } catch (error) {
            console.error("[ApimartProvider] generateImage Error:", error);
            throw error;
        }
    }

    async generateVideo(input: VideoGenerationInput): Promise<VideoGenerationOutput> {
        // Import debug logger
        const { debug, error: logError } = await import('@/lib/cli/utils/logger').catch(() => ({ debug: () => { }, error: () => { } }));

        // Map model override to the specific adapter
        const modelId = input.modelOverride || 'apimart-sora-2';

        debug(`[ApimartProvider] generateVideo with model: ${modelId}`);

        // Determine which adapter to use based on model ID
        let adapterModule;
        try {
            const modelIdLower = modelId.toLowerCase();

            if (modelIdLower.includes('sora')) {
                const { ApimartSora2Adapter } = await import('@/lib/video/adapters/apimart/apimartSora2Adapter');
                // Use the requested model ID (e.g., sora-2, sora-2-vip)
                adapterModule = new ApimartSora2Adapter(`apimart-${modelIdLower}`, modelId);
            } else if (modelIdLower.includes('wan')) {
                const { ApimartWan26Adapter } = await import('@/lib/video/adapters/apimart/apimartWan26Adapter');
                adapterModule = new ApimartWan26Adapter();
            } else if (modelIdLower.includes('veo')) {
                const { ApimartVeo3Adapter } = await import('@/lib/video/adapters/apimart/apimartVeo3Adapter');
                adapterModule = new ApimartVeo3Adapter();
            } else if (modelIdLower.includes('hailuo')) {
                const { ApimartHailuoAdapter } = await import('@/lib/video/adapters/apimart/apimartHailuoAdapter');
                adapterModule = new ApimartHailuoAdapter();
            } else if (modelIdLower.includes('seedance')) {
                const { ApimartSeedanceAdapter } = await import('@/lib/video/adapters/apimart/apimartSeedanceAdapter');
                adapterModule = new ApimartSeedanceAdapter();
            } else if (modelIdLower.includes('doubao')) {
                const { ApimartDoubaoAdapter } = await import('@/lib/video/adapters/apimart/apimartDoubaoAdapter');
                adapterModule = new ApimartDoubaoAdapter();
            } else {
                throw new Error(`Unknown Apimart model: ${modelId}`);
            }
        } catch (error) {
            const errorMsg = error instanceof Error ? error.message : `Failed to load adapter for model ${modelId}`;
            logError(`[ApimartProvider] Error loading adapter: ${errorMsg}`);
            throw new Error(errorMsg);
        }

        // Convert VideoGenerationInput to VideoShotSpec
        const spec: import("@/types/shotSpec").VideoShotSpec = {
            id: 'temp-id',
            panelId: 'temp-panel-id',
            type: 'video',
            status: 'pending',
            inputs: {
                positivePrompt: input.prompt || "",
                ...(input.startFrame || input.image ? { startImage: input.startFrame || input.image } : {}),
                ...(input.endFrame ? { endImage: input.endFrame } : {}),
                ...(input.characterReference ? { characterReferenceUrl: input.characterReference } : {}),
            },
            parameters: {
                model: modelId as import("@/types/shotSpec").VideoModel,
                duration: input.duration || 5,
                aspectRatio: (input.aspectRatio || "16:9") as "16:9" | "9:16" | "1:1",
                resolution: input.resolution as "720p" | "1080p" | undefined,
            },
            vendorParams: {
                withAudio: input.withAudio
            }
        };

        debug(`[ApimartProvider] generateVideo calling adapter with model: ${spec.parameters.model}`);

        const result = await adapterModule.generate(spec);

        if (!result.success || !result.taskId) {
            const errorMsg = result.error || "Unknown video generation error";
            logError(`[ApimartProvider] Video generation failed: ${errorMsg}`);
            const error = new Error(errorMsg);
            if (result.debug) {
                (error as any).debug = result.debug;
            }
            throw error;
        }

        return {
            taskId: result.taskId,
            mimeType: "video/mp4",
            debug: result.debug
        };
    }

    private mapAspectRatioToSize(aspectRatio: string, model: string): string {
        // Gemini 3 Pro and Gemini 2.5 Flash (Nano Banana) support 10 aspect ratios
        if (model === "gemini-3-pro-image-preview" || model === "gemini-2.5-flash-image-preview") {
            const geminiRatios: Record<string, string> = {
                "1:1": "1:1",
                "2:3": "2:3",
                "3:2": "3:2",
                "3:4": "3:4",
                "4:3": "4:3",
                "4:5": "4:5",
                "5:4": "5:4",
                "9:16": "9:16",
                "16:9": "16:9",
                "21:9": "21:9",
            };
            return geminiRatios[aspectRatio] || "1:1";
        }

        // Nano Banana (Gemini 2.5 Flash)
        if (model === "gemini-2.5-flash-image-preview" || model === "nano-banana") {
            const geminiRatios: Record<string, string> = {
                "1:1": "1:1",
                "2:3": "2:3",
                "3:2": "3:2",
                "3:4": "3:4",
                "4:3": "4:3",
                "4:5": "4:5",
                "5:4": "5:4",
                "9:16": "9:16",
                "16:9": "16:9",
                "21:9": "21:9",
            };
            return geminiRatios[aspectRatio] || "1:1";
        }

        // Seedream 4.5 supports 9 aspect ratios
        if (model === "doubao-seedream-4-5") {
            // Direct mapping for Seedream 4.5
            const seedreamRatios: Record<string, string> = {
                "1:1": "1:1",
                "4:3": "4:3",
                "3:4": "3:4",
                "16:9": "16:9",
                "9:16": "9:16",
                "3:2": "3:2",
                "2:3": "2:3",
                "21:9": "21:9",
                "9:21": "9:21",
            };
            return seedreamRatios[aspectRatio] || "1:1";
        }

        // GPT-4o Image only supports limited ratios
        switch (aspectRatio) {
            case "1:1":
                return "1:1";
            case "2:3":
                return "2:3";
            case "3:2":
                return "3:2";
            // Map unsupported ratios to closest supported ones
            case "16:9":
            case "4:3":
                return "3:2"; // Horizontal
            case "9:16":
            case "3:4":
                return "2:3"; // Vertical
            default:
                return "1:1"; // Default to square
        }
    }



    async checkImageStatus(taskId: string): Promise<ApimartCheckStatusResult> {
        const apiKey = this.imageConfig?.api_key || process.env.APIMART_API_KEY;
        if (!apiKey) {
            throw new Error("Apimart API Key is required");
        }

        const statusUrl = `https://api.apimart.ai/v1/tasks/${taskId}`;

        try {
            const response = await fetch(statusUrl, {
                headers: {
                    "Authorization": `Bearer ${apiKey}`,
                },
            });

            if (!response.ok) {
                throw new Error(`Status check failed: ${response.status}`);
            }

            const wrapper: ApimartTaskStatusResponse = await response.json();
            const taskData = wrapper.data;

            if (!taskData) {
                throw new Error("Invalid response format");
            }

            if (taskData.status === "completed") {
                if (taskData.result?.images && taskData.result.images.length > 0) {
                    const imageEntry = taskData.result.images[0];
                    let imageUrl: string;

                    if (typeof imageEntry === 'string') {
                        imageUrl = imageEntry;
                    } else if (typeof imageEntry === 'object' && 'url' in imageEntry && Array.isArray(imageEntry.url) && imageEntry.url.length > 0) {
                        imageUrl = imageEntry.url[0];
                    } else {
                        throw new Error("Failed to parse image URL from Apimart task result");
                    }

                    // Download image and convert to base64
                    const imgResponse = await fetch(imageUrl);
                    if (!imgResponse.ok) {
                        throw new Error(`Failed to download image: ${imgResponse.statusText}`);
                    }

                    const arrayBuffer = await imgResponse.arrayBuffer();
                    const base64 = Buffer.from(arrayBuffer).toString("base64");

                    return {
                        status: "completed",
                        imageData: base64,
                        mimeType: "image/png"
                    };
                }
                return { status: "failed", error: "Task completed but no image URL found" };
            } else if (taskData.status === "failed") {
                return { status: "failed", error: taskData.error?.message || "Image generation failed" };
            } else if (taskData.status === "cancelled") {
                return { status: "failed", error: "Task was cancelled" };
            }

            return {
                status: taskData.status || "pending",
                progress: taskData.progress
            };

        } catch (error) {
            console.error(`[ApimartProvider] Check status error for ${taskId}:`, error);
            throw error;
        }
    }
    async pollForImageCompletion(taskId: string): Promise<ImageGenerationOutput> {
        const maxAttempts = 60; // 2 minutes (2s interval)
        const interval = 2000;

        for (let i = 0; i < maxAttempts; i++) {
            await new Promise(resolve => setTimeout(resolve, interval));

            try {
                const status = await this.checkImageStatus(taskId);

                if (status.status === 'completed' && status.imageData) {
                    return {
                        imageData: status.imageData,
                        mimeType: status.mimeType || "image/png",
                        taskId
                    };
                }

                if (status.status === 'failed') {
                    throw new Error(status.error || "Image generation failed");
                }

                // If pending/processing, continue loop
            } catch (error) {
                console.warn(`[ApimartProvider] Poll warning for ${taskId}:`, error);
                // Continue polling even on transient errors, unless critical
                // But if it's a real API error (like 401/404), maybe we should throw?
                // For now, let's assume transient unless repeated.
            }
        }

        throw new Error("Image generation timed out");
    }
}

