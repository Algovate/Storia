export interface ModelDefinition {
    id: string;
    name: string;
    provider: string;
    type: "image" | "video" | "tts" | "text" | "image_edit";
    description?: string;
    enabled: boolean;
    detailedCapabilities?: {
        maxOutputTokens?: number;
        defaultTemperature?: number;
        [key: string]: unknown;
    };
}
