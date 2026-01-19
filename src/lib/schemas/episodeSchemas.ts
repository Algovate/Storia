import { z } from "zod";
import { DEFAULT_TTS_MODEL, DEFAULT_IMAGE_MODEL, DEFAULT_VIDEO_MODEL } from "@/lib/config/constants";
import { DEFAULT_SINGLE_CLIP_MODE } from "@/lib/video/utils/videoConfigUtils";

/**
 * Default values for new episode creation
 */
export const EPISODE_DEFAULTS = {
    ttsModel: DEFAULT_TTS_MODEL,
    imageGenModel: DEFAULT_IMAGE_MODEL,
    videoModel: DEFAULT_VIDEO_MODEL,
    targetDuration: 90, // 1.5 minutes
    aspectRatio: "16:9",
    videoGenerationConfig: { enableModelAudio: true, transitionDuration: 0.35, singleClipMode: DEFAULT_SINGLE_CLIP_MODE },
} as const;

/**
 * Zod schema for episode creation
 */
export const createEpisodeSchema = z.object({
    name: z.string().min(1, "剧集名称不能为空").max(100),
    description: z.string().max(500).optional(),
    representationType: z.enum(["comic", "live_action", "anime", "illustration", "three_d"]),
    stylePreset: z.string().optional().nullable(),
    styleDetail: z.string().optional().nullable(),
    seriesId: z.string().cuid().optional().nullable(),
    episodeNumber: z.number().int().min(1).optional().default(1),
    ttsModel: z.enum(["volcengine", "gemini"]).optional().default(EPISODE_DEFAULTS.ttsModel),
    imageGenModel: z.enum([
        "doubao",
        "gemini-3-pro-image-preview"
    ]).optional().default(EPISODE_DEFAULTS.imageGenModel),
    targetDuration: z.number().min(30).max(600).optional().default(EPISODE_DEFAULTS.targetDuration),
    editingBuffer: z.number().min(1.0).max(3.0).optional().default(1.0),
    aspectRatio: z.string().optional().default(EPISODE_DEFAULTS.aspectRatio),
    sandiaoMode: z.boolean().optional().default(false),
});

export type CreateEpisodeInput = z.infer<typeof createEpisodeSchema>;

/**
 * Zod schema for episode updates
 */
export const updateEpisodeSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional().nullable(),
    representationType: z.enum(["comic", "live_action", "anime", "illustration", "three_d"]).optional(),
    stylePreset: z.string().optional().nullable(),
    styleDetail: z.string().optional().nullable(),
    aspectRatio: z.string().optional(),
    videoModel: z.string().optional(),
    imageGenModel: z.enum([
        "doubao",
        "models/qwen3-plus",
        "models/gemini-3-pro-image-preview"
    ]).optional(),
    seriesId: z.string().cuid().optional().nullable(),
    episodeNumber: z.number().int().min(1).optional(),
    narratorVoiceId: z.string().optional(),
    narrationPreference: z.enum(["auto", "low", "none"]).optional(),
    globalNegativePrompt: z.string().optional(),
    skipConsistencyCheck: z.boolean().optional(),
    sandiaoMode: z.boolean().optional(),
    enableModelAudio: z.boolean().optional(),
    transitionDuration: z.number().min(0).max(2).optional(),
    targetDuration: z.number().min(30).max(600).optional(),
});

export type UpdateEpisodeInput = z.infer<typeof updateEpisodeSchema>;
