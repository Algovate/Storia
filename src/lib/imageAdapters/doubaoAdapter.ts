/**
 * Doubao Image Adapter
 *
 * Implements image generation using Volcengine Doubao/Seedream API.
 * API Reference: https://www.volcengine.com/docs/6791/1361403
 *
 * Model: doubao-seedream-4-5-250828 (or endpoint ID)
 * Supports text-to-image with optional reference images.
 */

import { ImageAdapter, ImageGenEngine, ImageGenerationInput, ImageGenerationOutput } from "./types";
import { getServicesConfig } from "@/lib/config/server";

// Get config from YAML
const volcengineImageConfig = getServicesConfig().volcengine.image;

// API endpoint from config
const DOUBAO_API_BASE = volcengineImageConfig.api_url;

// Default model from config
const DEFAULT_MODEL = volcengineImageConfig.default_model;

interface DoubaoImageRequest {
    model: string;
    prompt: string;
    n?: number;
    size?: string;
    response_format?: "url" | "b64_json";
    image?: string[];  // Reference images as URLs or base64
    watermark?: boolean;  // Whether to add AI watermark (default: true)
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

/**
 * Check if Doubao is properly configured
 */
export function isDoubaoConfigured(): boolean {
    return !!process.env.VOLCENGINE_ARK_API_KEY;
}

/**
 * Get the Doubao model name from environment or use default
 */
function getDoubaoModel(): string {
    return process.env.DOUBAO_IMAGE_MODEL || DEFAULT_MODEL;
}

/**
 * Map aspect ratio to Doubao size format
 * Doubao requires minimum 3686400 pixels (~1920x1920)
 * Using 2K+ sizes to meet this requirement.
 */
function mapAspectRatioToSize(aspectRatio?: string): string {
    switch (aspectRatio) {
        case "16:9":
            return "2560x1440";  // 3,686,400 pixels - exactly minimum
        case "9:16":
            return "1440x2560";
        case "4:3":
            return "2560x1920";  // 4,915,200 pixels - above minimum
        case "3:4":
            return "1920x2560";
        case "1:1":
        default:
            return "2048x2048";  // 4,194,304 pixels - above minimum
    }
}

export class DoubaoImageAdapter implements ImageAdapter {
    engine: ImageGenEngine = "doubao";

    private apiKey?: string;
    private baseUrl = DOUBAO_API_BASE;

    constructor() {
        this.apiKey = process.env.VOLCENGINE_ARK_API_KEY;
    }

    isConfigured(): boolean {
        return isDoubaoConfigured();
    }

    async generate(input: ImageGenerationInput): Promise<ImageGenerationOutput> {
        if (!this.apiKey) {
            throw new Error("Volcengine ARK API key not configured. Set VOLCENGINE_ARK_API_KEY environment variable.");
        }

        const { prompt, referenceImages, aspectRatio } = input;

        // Build request
        const requestBody: DoubaoImageRequest = {
            model: getDoubaoModel(),
            prompt,
            n: 1,
            size: mapAspectRatioToSize(aspectRatio),
            response_format: "b64_json",  // Get base64 directly
            watermark: false,  // Disable AI watermark
        };

        // Add reference images if provided
        // Doubao accepts reference images as URLs or base64 data URIs
        if (referenceImages && referenceImages.length > 0) {
            requestBody.image = referenceImages.map(img => {
                // Convert to data URI format if not already
                if (img.data.startsWith("data:")) {
                    return img.data;
                }
                const mimeType = img.mimeType || "image/png";
                return `data:${mimeType};base64,${img.data}`;
            });
        }

        // Make API request
        const response = await fetch(`${this.baseUrl}/api/v3/images/generations`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${this.apiKey}`,
            },
            body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error("[DoubaoImageAdapter] API error:", response.status, errorText);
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
            // If we got a URL, fetch the image and convert to base64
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
}
