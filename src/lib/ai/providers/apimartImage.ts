/**
 * Apimart Image Provider
 * 
 * Supports GPT-4o image generation via Apimart API
 */

import { AIProvider, GenerateContentParams, UnifiedResponse, ImageGenerationInput, ImageGenerationOutput } from "./types";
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
        images?: string[];
        videos?: string[];
    };
    error?: {
        code: string;
        message: string;
    };
    created?: string;
    completed?: string;
}

export class ApimartImageProvider implements AIProvider {
    id = "apimart-image";
    private apiKey: string;
    private config!: ApimartImageConfig;

    constructor(apiKey?: string) {
        this.apiKey = apiKey || process.env.APIMART_API_KEY || "";
        this.loadConfig();
    }

    private loadConfig(): void {
        try {
            // Use require only in Node.js context
            if (typeof window === "undefined") {
                const providersConfig = getProvidersConfig();

                this.config = providersConfig.apimart_image || {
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
        this.config = {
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

    // Required by AIProvider interface but not used for image generation
    async generateContent(params: GenerateContentParams): Promise<UnifiedResponse> {
        throw new Error("Text generation not supported by Apimart Image Provider");
    }

    async generateImage(input: ImageGenerationInput): Promise<ImageGenerationOutput> {
        if (!this.apiKey) {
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
            const max = this.config.models?.[model]?.max_reference_images || 5;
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
            // Safe request logging
            const safeBody = { ...requestBody };
            if (safeBody.image_urls && Array.isArray(safeBody.image_urls)) {
                safeBody.image_urls = safeBody.image_urls.map(url =>
                    url.length > 100 ? `${url.substring(0, 50)}... [truncated ${url.length} chars]` : url
                );
            }
            console.log(`[ApimartImageProvider] Generating image:`, JSON.stringify(safeBody, null, 2));

            // Submit generation request
            const response = await fetch(this.config.api_url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${this.apiKey}`,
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

            // Poll for completion
            return await this.pollForTaskResult(taskId);

        } catch (error) {
            console.error("[ApimartImageProvider] generateImage Error:", error);
            throw error;
        }
    }

    private mapAspectRatioToSize(aspectRatio: string, model: string): string {
        // Gemini 3 Pro supports 10 aspect ratios including 4:5 and 5:4
        if (model === "gemini-3-pro-image-preview") {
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

    private async pollForTaskResult(taskId: string): Promise<ImageGenerationOutput> {
        const statusUrl = `https://api.apimart.ai/v1/tasks/${taskId}`;
        const maxRetries = 300; // Poll for up to 300 seconds (5 minutes)
        const delayMs = 1000; // 1 second between polls

        for (let i = 0; i < maxRetries; i++) {
            await new Promise(resolve => setTimeout(resolve, delayMs));

            const response = await fetch(statusUrl, {
                headers: {
                    "Authorization": `Bearer ${this.apiKey}`,
                },
            });

            if (!response.ok) {
                console.warn(`[ApimartImageProvider] Poll failed: ${response.status}`);
                continue;
            }

            const data: ApimartTaskResponse = await response.json();

            if (data.status === "completed") {
                if (data.result?.images && data.result.images.length > 0) {
                    const imageUrl = data.result.images[0];

                    // Download image and convert to base64
                    const imgResponse = await fetch(imageUrl);
                    if (!imgResponse.ok) {
                        throw new Error(`Failed to download image from Apimart: ${imgResponse.statusText}`);
                    }

                    const arrayBuffer = await imgResponse.arrayBuffer();
                    const base64 = Buffer.from(arrayBuffer).toString("base64");

                    return {
                        imageData: base64,
                        mimeType: "image/png"
                    };
                }
                throw new Error("Task completed but no image URL found");
            } else if (data.status === "failed") {
                const errorMsg = data.error?.message || "Image generation failed";
                throw new Error(errorMsg);
            } else if (data.status === "cancelled") {
                throw new Error("Task was cancelled");
            }

            // Still processing, continue polling
        }

        throw new Error("Image generation timed out");
    }
}
