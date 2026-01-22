
export interface GenerateContentParams {
    model: string;
    contents: any[];
    config?: any;
}

export interface UnifiedResponse {
    text: string;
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
    imageData: string;
    mimeType: string;
}

export interface ImageEditInput {
    sourceImage: string;          // Base64 encoded source image
    prompt: string;                // Edit instruction
    modelOverride?: string;        // Model to use
    guidanceScale?: number;        // Guidance strength (1.0-10.0)
    size?: string;                 // "adaptive" | "1024x1024" | etc.
}

export interface VideoGenerationOutput {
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
    startFrame?: string; // URL or Base64
    endFrame?: string; // URL or Base64
    characterReference?: string; // URL or Base64

    // Parameters
    modelOverride?: string;
    duration?: number; // Duration in seconds (if supported)
    resolution?: "720p" | "1080p";
    aspectRatio?: string; // "16:9", "9:16", "1:1"
    withAudio?: boolean; // Request audio generation if supported
}
