import { NextRequest, NextResponse } from "next/server";
import type { ModelDefinition } from "@/lib/models/registry";
import { getAllModels, getActiveModels } from "@/lib/models/registry";
import { getModelsConfig } from "@/lib/config/loader";
import type { ModelsConfig, ModelConfig } from "@/lib/config/loader";
import { getImageModelCapabilities, getVideoModelCapabilities, getImageEditModelCapabilities } from "@/lib/modelCapabilities";

interface ModelWithCapabilities extends ModelDefinition {
    detailedCapabilities?: Record<string, unknown>;
}

function getModelConfigByType(config: ModelsConfig, modelType: ModelDefinition["type"], modelId: string): ModelConfig | undefined {
    switch (modelType) {
        case "image":
            return config.image_models[modelId];
        case "video":
            return config.video_models[modelId];
        case "tts":
            return config.tts_models[modelId];
        case "text":
            return config.text_models[modelId];
        case "image_edit":
            return config.image_edit_models?.[modelId];
        default:
            return undefined;
    }
}

function getImageCapabilities(modelId: string, modelConfig?: ModelConfig): Record<string, unknown> {
    const caps = getImageModelCapabilities(modelId);
    const config = modelConfig as { supported_aspect_ratios?: string[] } | undefined;
    return {
        supportsAspectRatio: caps.supportsAspectRatio,
        supportsResolution: caps.supportsResolution,
        supportsReferenceImages: caps.supportsReferenceImages,
        maxReferenceImages: caps.maxReferenceImages,
        defaultAspectRatio: caps.defaultAspectRatio,
        supportedAspectRatios: config?.supported_aspect_ratios || [],
    };
}

function getVideoCapabilities(modelId: string): Record<string, unknown> {
    const caps = getVideoModelCapabilities(modelId);
    return {
        supportsStartFrame: caps.supportsStartFrame,
        supportsEndFrame: caps.supportsEndFrame,
        supportsReferenceImage: caps.supportsReferenceImage,
        supportsCharacterVideoReference: caps.supportsCharacterVideoReference,
        supportsMultipleReferenceImages: caps.supportsMultipleReferenceImages,
        maxReferenceImages: caps.maxReferenceImages,
        minDuration: caps.minDuration,
        maxDuration: caps.maxDuration,
        supportedDurations: caps.supportedDurations,
        asyncGeneration: caps.asyncGeneration,
        resolutions: caps.resolutions,
        supportsAudio: caps.supportsAudio,
        supportedAspectRatios: caps.supportedAspectRatios,
        supportsMultiShotNarrative: caps.supportsMultiShotNarrative,
        multiShotNarrativeType: caps.multiShotNarrativeType,
        defaultDuration: caps.defaultDuration,
    };
}

function getImageEditCapabilities(modelId: string): Record<string, unknown> {
    const caps = getImageEditModelCapabilities(modelId);
    return {
        supportsPrompt: caps.supportsPrompt,
        supportsSourceImage: caps.supportsSourceImage,
        supportsSeed: caps.supportsSeed,
        supportsGuidanceScale: caps.supportsGuidanceScale,
        defaultGuidanceScale: caps.defaultGuidanceScale,
        guidanceScaleRange: caps.guidanceScaleRange,
        supportedSizes: caps.supportedSizes,
        defaultSize: caps.defaultSize,
        supportsWatermark: caps.supportsWatermark,
    };
}

function getTTSCapabilities(modelConfig: ModelConfig): Record<string, unknown> {
    const config = modelConfig as {
        max_text_length?: number;
        supported_languages?: string[];
        supported_formats?: string[];
        default_format?: string;
        supports_streaming?: boolean;
        supports_voice_cloning?: boolean;
        max_voices?: number;
        default_sample_rate?: number;
        low_latency?: boolean;
        controllable_parameters?: string[];
    };
    return {
        maxTextLength: config.max_text_length,
        supportedLanguages: config.supported_languages || [],
        supportedFormats: config.supported_formats || [],
        defaultFormat: config.default_format,
        supportsStreaming: config.supports_streaming,
        supportsVoiceCloning: config.supports_voice_cloning,
        maxVoices: config.max_voices,
        defaultSampleRate: config.default_sample_rate,
        lowLatency: config.low_latency,
        controllableParameters: config.controllable_parameters || [],
    };
}

function getTextCapabilities(modelConfig: ModelConfig): Record<string, unknown> {
    const config = modelConfig as {
        context_window?: number;
        max_output_tokens?: number;
        supports_vision?: boolean;
        supports_function_calling?: boolean;
        supports_json_mode?: boolean;
        supports_streaming?: boolean;
        supports_thinking?: boolean;
        default_temperature?: number;
        pricing_tier?: string;
    };
    return {
        contextWindow: config.context_window,
        maxOutputTokens: config.max_output_tokens,
        supportsVision: config.supports_vision,
        supportsFunctionCalling: config.supports_function_calling,
        supportsJsonMode: config.supports_json_mode,
        supportsStreaming: config.supports_streaming,
        supportsThinking: config.supports_thinking,
        defaultTemperature: config.default_temperature,
        pricingTier: config.pricing_tier,
    };
}

function enrichModelWithCapabilities(model: ModelDefinition): ModelWithCapabilities {
    const config = getModelsConfig();
    const modelConfig = getModelConfigByType(config, model.type, model.id);

    let detailedCapabilities: Record<string, unknown> | undefined;

    try {
        switch (model.type) {
            case "image":
                detailedCapabilities = getImageCapabilities(model.id, modelConfig);
                break;
            case "video":
                detailedCapabilities = getVideoCapabilities(model.id);
                break;
            case "image_edit":
                detailedCapabilities = getImageEditCapabilities(model.id);
                break;
            case "tts":
                if (modelConfig) {
                    detailedCapabilities = getTTSCapabilities(modelConfig);
                }
                break;
            case "text":
                if (modelConfig) {
                    detailedCapabilities = getTextCapabilities(modelConfig);
                }
                break;
        }
    } catch (error) {
        console.error(`Failed to get capabilities for model ${model.id}:`, error);
    }

    return {
        ...model,
        detailedCapabilities: detailedCapabilities && Object.keys(detailedCapabilities).length > 0
            ? detailedCapabilities
            : undefined,
    };
}

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const type = searchParams.get("type") as ModelDefinition["type"] | null;
    const admin = searchParams.get("admin") === "true";
    const withCapabilities = searchParams.get("capabilities") === "true";

    // If active filtering is requested (default for UI)
    if (!admin) {
        let models = getActiveModels(type || undefined);

        // Add detailed capabilities if requested
        if (withCapabilities) {
            models = models.map(enrichModelWithCapabilities);
        }

        return NextResponse.json({ models });
    }

    // Admin view gets everything
    let models = getAllModels();
    if (type) {
        models = models.filter(m => m.type === type);
    }

    // Add detailed capabilities if requested
    if (withCapabilities) {
        models = models.map(enrichModelWithCapabilities);
    }

    return NextResponse.json({ models });
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { id, enabled } = body;

        if (!id || typeof enabled !== "boolean") {
            return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
        }

        // Import dynamically to avoid circular dependencies if any (though status.ts is leaf)
        const { setModelStatus } = await import("@/lib/models/status");
        setModelStatus(id, enabled);

        return NextResponse.json({ success: true, id, enabled });
    } catch (error) {
        console.error("Failed to update model status:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
