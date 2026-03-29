
import { z } from "zod";
import { DEFAULT_PANELING_STRATEGY, PANELING_STRATEGY_VALUES } from "@/lib/story/panelingStrategy";
import { DEFAULT_GENERATION_ENGINE } from "@/lib/video/utils/videoConfigUtils";

/**
 * Default values for new episode creation
 */
export const EPISODE_DEFAULTS = {
    targetDuration: 90, // 1.5 minutes
    aspectRatio: "16:9",
    panelingStrategy: DEFAULT_PANELING_STRATEGY,
    videoGenerationConfig: {
        enableModelAudio: false,
        transitionDuration: 0.35,
        generationEngine: DEFAULT_GENERATION_ENGINE,
        gridIncludeBlackFrame: false,
        promptStrategy: "AUTO_TEMPLATE",
        referenceInputMode: "SINGLE_IMAGE",
        singleImageSource: "RAW_FRAME",
        frameConstraintsPreference: "START_ONLY",
        mediaReferencePolicy: "MULTI_MODAL",
    },
} as const;


/**
 * Zod schema for episode creation
 */
export const createEpisodeSchema = z.object({
    name: z.string().min(1, "剧集名称不能为空").max(100),
    description: z.string().max(500).optional(),
    representationType: z.enum(["comic", "live_action", "anime", "illustration", "three_d"]),
    panelingStrategy: z.enum(PANELING_STRATEGY_VALUES).optional().default(EPISODE_DEFAULTS.panelingStrategy),
    stylePreset: z.string().optional().nullable(),
    styleDetail: z.string().optional().nullable(),
    seriesId: z.string().cuid().optional().nullable(),
    episodeNumber: z.number().int().min(1).optional().default(1),
    ttsModel: z.enum(["volcengine", "gemini", "qwen3-tts-flash", "doubao-tts", "minimax", "minimax-tts"]).optional().nullable(),
    imageGenModel: z.string().optional().nullable(), // Validated dynamically from models registry
    targetDuration: z.number().min(30).max(600).optional().default(EPISODE_DEFAULTS.targetDuration),
    editingBuffer: z.number().min(1.0).max(3.0).optional().default(1.0),
    aspectRatio: z.string().optional().default(EPISODE_DEFAULTS.aspectRatio),
    videoMode: z.enum(["dialogue", "narrative"]).optional().default("narrative"),
});


export type CreateEpisodeInput = z.infer<typeof createEpisodeSchema>;

/**
 * Zod schema for episode updates
 */
export const updateEpisodeSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional().nullable(),
    representationType: z.enum(["comic", "live_action", "anime", "illustration", "three_d"]).optional(),
    panelingStrategy: z.enum(PANELING_STRATEGY_VALUES).optional(),
    stylePreset: z.string().optional().nullable(),
    styleDetail: z.string().optional().nullable(),
    aspectRatio: z.string().optional(),
    videoModel: z.string().optional(),
    imageGenModel: z.string().optional(), // Validated dynamically from models registry
    seriesId: z.string().cuid().optional().nullable(),
    episodeNumber: z.number().int().min(1).optional(),
    narratorVoiceId: z.string().optional(),
    narrationPreference: z.enum(["auto", "low", "none"]).optional(),
    videoMode: z.enum(["dialogue", "narrative"]).optional(),
    globalNegativePrompt: z.string().optional(),
    skipConsistencyCheck: z.boolean().optional(),
    enableModelAudio: z.boolean().optional(),
    transitionDuration: z.number().min(0).max(2).optional(),
    targetDuration: z.number().min(30).max(600).optional(),
});

export type UpdateEpisodeInput = z.infer<typeof updateEpisodeSchema>;
