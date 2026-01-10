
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
    | "end_frame";

export interface ImageGenerationInput {
    prompt: string;
    referenceImages?: Array<{ data: string; mimeType?: string; label?: string }>;
    aspectRatio?: string;
    resolution?: "1K" | "2K" | "4K";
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

export interface AIProvider {
    id: string; // "google", "volcengine"
    generateContent(params: GenerateContentParams): Promise<UnifiedResponse>;
    generateImage?(input: ImageGenerationInput): Promise<ImageGenerationOutput>;
    editImage?(input: ImageEditInput): Promise<ImageGenerationOutput>;
}
