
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

export interface AIProvider {
    id: string; // "google", "volcengine"
    generateContent(params: GenerateContentParams): Promise<UnifiedResponse>;
    generateImage?(input: ImageGenerationInput): Promise<ImageGenerationOutput>;
}
