
export interface GenerateContentParams {
    model: string;
    prompt?: string;
    messages?: Array<{ role: string; content: string }>;
    systemPrompt?: string;
    modelOverride?: string;
    maxTokens?: number;
    temperature?: number;
    contents: any[];
    config?: any;
}

export interface UnifiedResponse {
    text: string;
    content?: string;
    model?: string;
    provider?: string;
    usage?: {
        promptTokens?: number;
        completionTokens?: number;
        totalTokens?: number;
    };
    candidates?: any[];
    usageMetadata?: any;
    promptFeedback?: any;
}

export type ImageUsageContext =
    | "character_reference"
    | "scene_reference"
    | "panel"
    | "end_frame"
    | "location_reference";

export interface ImageGenerationInput {
    prompt: string;
    referenceImages?: Array<{ data: string; mimeType?: string; label?: string }>;
    aspectRatio?: string;
    resolution?: "1K" | "2K" | "4K";
    size?: string;  // Direct size specification, e.g., "1280x720" (takes precedence over aspectRatio mapping)
    usageContext?: ImageUsageContext;
    modelOverride?: string;
}

export interface ImageGenerationOutput {
    imageData?: string;
    mimeType?: string;
    taskId?: string; // For async generation
    images?: Array<{
        imageData: string;
        mimeType?: string;
    }>;
}

export interface ImageEditInput {
    sourceImage: string;          // Base64 encoded source image
    prompt: string;                // Edit instruction
    modelOverride?: string;        // Model to use
    guidanceScale?: number;        // Guidance strength (1.0-10.0)
    size?: string;                 // "adaptive" | "1024x1024" | etc.
}

export interface VideoGenerationOutput {
    /** Debug information: AI provider request/response (optional, for debugging) */
    debug?: {
        provider?: string;
        request?: Record<string, unknown>;
        response?: Record<string, unknown>;
    };
    videoData?: string; // URL or Base64
    taskId?: string; // For async generation
    mimeType?: string;
}

export interface AIProvider {
    id: string; // "google", "volcengine", "alibaba"
    generateContent(params: GenerateContentParams): Promise<UnifiedResponse>;
    generateImage?(input: ImageGenerationInput): Promise<ImageGenerationOutput>;
    editImage?(input: ImageEditInput): Promise<ImageGenerationOutput>;
    generateVideo?(input: VideoGenerationInput): Promise<VideoGenerationOutput>;
}

export interface VideoGenerationInput {
    prompt: string; // Made required as it's usually essential
    image?: string; // Legacy/Simple image input (URL or Base64)

    // Rich video inputs
    startFrame?: string; // Image URL or Base64 (for image-to-video models)
    endFrame?: string; // Image URL or Base64 (for end frame constraint)
    characterReference?: string; // Video URL (角色视频参考, for character video reference, not image)

    // Parameters
    modelOverride?: string;
    duration?: number; // Duration in seconds (if supported)
    resolution?: "720p" | "1080p";
    aspectRatio?: string; // "16:9", "9:16", "1:1"
    size?: string; // Direct size specification, e.g., "1280x720"
    withAudio?: boolean; // Request audio generation if supported
}
