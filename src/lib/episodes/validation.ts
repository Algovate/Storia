import { z } from "zod";
import { getEffectiveModel } from "@/lib/config/loader";
import { getAllModels } from "@/lib/models/registry";
import { parseProductionLocks } from "@/lib/utils/productionLocks";
import { errorResponse } from "@/lib/api/utils";
import { NextResponse } from "next/server";
import { PANELING_STRATEGY_VALUES } from "@/lib/story/panelingStrategy";

// VoiceConfig schema for narrator voice configuration
export const voiceConfigSchema = z.object({
    voiceId: z.string(),
    timbre: z.enum(["light", "thick"]).optional(),
    speed: z.enum(["slow", "normal", "fast"]).optional(),
    emotionVariation: z.boolean().optional(),
    speechHabits: z.string().optional(),
}).nullable();

export const videoGenerationConfigSchema = z.object({
    enableModelAudio: z.boolean().optional(),
    transitionDuration: z.number().min(0).max(2).optional(),
    generationEngine: z.enum(["native", "stitched"]).optional(),
    gridIncludeBlackFrame: z.boolean().optional(),
    promptStrategy: z.enum(["AUTO_TEMPLATE", "OMNI_REF"]).optional(),
    referenceInputMode: z.enum(["SINGLE_IMAGE", "MULTI_IMAGE"]).optional(),
    singleImageSource: z.enum(["RAW_FRAME", "SMART_GRID"]).optional(),
    frameConstraintsPreference: z.enum(["NONE", "START_ONLY", "START_END"]).optional(),
    mediaReferencePolicy: z.enum(["IMAGE_ONLY", "MULTI_MODAL"]).optional(),
}).nullable();

/**
 * Zod schema for episode updates
 */
export const updateEpisodeSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional(),
    status: z.enum(["INIT", "STORY_READY", "REF_READY", "GENERATING", "VERIFYING", "DONE"]).optional(),
    representationType: z.enum(["comic", "live_action", "anime", "illustration", "three_d"]).optional(),
    panelingStrategy: z.enum(PANELING_STRATEGY_VALUES).optional(),
    stylePreset: z.string().optional().nullable(),
    styleDetail: z.string().optional().nullable(),
    soraGenerationStyle: z.string().optional().nullable(),
    aspectRatio: z.string().optional(), // Aspect ratio for all panels (e.g., "16:9", "1:1", "9:16")
    videoModel: z.string().optional(), // Video generation model (e.g., "local-ffmpeg", "volcengine-v2")
    ttsModel: z.enum(["volcengine", "gemini", "qwen3-tts-flash", "doubao-tts", "minimax", "minimax-tts"]).optional(), // TTS model
    imageGenModel: z.string().optional(), // Image generation model (validated dynamically from models registry)
    seriesId: z.string().cuid().optional().nullable(),
    episodeNumber: z.number().int().min(1).optional().nullable(),
    globalNegativePrompt: z.string().optional(), // Negative prompt
    skipConsistencyCheck: z.boolean().optional(), // Episode-level quality check toggle
    targetDuration: z.number().min(30).max(600).optional(), // Target video duration in seconds
    audioDirectorAutoGenerateBgm: z.boolean().optional(), // Auto-generate BGM after audio director analysis
    narratorVoiceConfig: voiceConfigSchema.optional(), // Episode narrator voice config
    narrationPreference: z.enum(["auto", "low", "none"]).optional(),
    videoGenerationConfig: videoGenerationConfigSchema.optional(), // Episode video config
    sanitizationConfig: z.object({
        enableLazySanitize: z.boolean().optional(),
        minLength: z.number().int().min(0).optional(),
        enabled: z.boolean().optional(),
        whitelistEnabled: z.boolean().optional(),
    }).optional().nullable(), // Episode sanitization config
    referenceStrategy: z.enum(["SINGLE_FRAME", "SMART_GRID", "OMNI_REF", "MULTI_REFERENCE"]).optional(), // Legacy reference strategy
    productionStrategy: z.string().optional(), // Production strategy (e.g., "cost-saving")
    styleReferenceImages: z.string().nullable().optional(), // JSON: array of image URLs (priority > Series)
    videoMode: z.enum(["dialogue", "narrative"]).optional(), // Narrative mode: dialogue(剧情) | narrative(解说)
}).strip();

interface ProductionLocks {
    imageGenModel?: boolean;
    videoModel?: boolean;
    panelingStrategy?: boolean;
    lockGenerationEngine?: boolean;
}

/**
 * Validate production locks and return list of locked fields being updated
 */
export function validateProductionLocks(
    productionLocks: string | Record<string, unknown> | null | undefined,
    validatedData: z.infer<typeof updateEpisodeSchema>
): string[] {
    const locks = parseProductionLocks(productionLocks) as ProductionLocks | null;
    if (!locks) return [];

    const lockedFields: string[] = [];

    if (locks.imageGenModel && validatedData.imageGenModel !== undefined) {
        lockedFields.push("imageGenModel");
    }
    if (locks.videoModel && validatedData.videoModel !== undefined) {
        lockedFields.push("videoModel");
    }
    if (locks.panelingStrategy && validatedData.panelingStrategy !== undefined) {
        lockedFields.push("panelingStrategy");
    }

    if (locks.lockGenerationEngine && validatedData.videoGenerationConfig !== undefined) {
        if (validatedData.videoGenerationConfig?.generationEngine !== undefined) {
            lockedFields.push("generationEngine");
        }
    }

    return lockedFields;
}

/**
 * Validate and migrate imageGenModel if provided
 */
export function validateAndMigrateImageModel(
    validatedData: z.infer<typeof updateEpisodeSchema>
): NextResponse | null {
    if (validatedData.imageGenModel === undefined) {
        return null;
    }

    if (validatedData.imageGenModel === "doubao") {
        validatedData.imageGenModel = getEffectiveModel("image_generation");
    }

    const allModels = getAllModels();
    const imageModels = allModels.filter(m => m.type === "image");
    const modelExists = imageModels.some(m => m.id === validatedData.imageGenModel);

    if (!modelExists) {
        console.error(
            `Invalid imageGenModel: ${validatedData.imageGenModel}. Available: ${imageModels.map(m => m.id).join(", ")}`
        );
        return errorResponse(
            `无效的图像生成模型: ${validatedData.imageGenModel}`,
            400
        );
    }

    return null;
}
