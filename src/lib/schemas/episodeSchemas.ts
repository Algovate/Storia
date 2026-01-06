import { z } from "zod";

/**
 * Default values for new episode creation
 */
export const EPISODE_DEFAULTS = {
    ttsModel: "volcengine" as const,
    imageGenModel: "doubao" as const,
    videoModel: "volcengine-seedance" as const,
    targetDuration: 180, // 3 minutes
    videoGenerationConfig: { enableModelAudio: true },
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
    imageGenModel: z.enum(["gemini", "doubao"]).optional().default(EPISODE_DEFAULTS.imageGenModel),
    targetDuration: z.number().min(30).max(600).optional().default(EPISODE_DEFAULTS.targetDuration),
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
    imageGenModel: z.enum(["gemini", "doubao"]).optional(),
    seriesId: z.string().cuid().optional().nullable(),
    episodeNumber: z.number().int().min(1).optional(),
    narratorVoiceId: z.string().optional(),
    narrationPreference: z.enum(["auto", "low", "none"]).optional(),
    globalNegativePrompt: z.string().optional(),
    skipConsistencyCheck: z.boolean().optional(),
    enableModelAudio: z.boolean().optional(),
    targetDuration: z.number().min(30).max(600).optional(),
});

export type UpdateEpisodeInput = z.infer<typeof updateEpisodeSchema>;

// Legacy exports for backward compatibility
export const PROJECT_DEFAULTS = EPISODE_DEFAULTS;
export const createProjectSchema = createEpisodeSchema;
export const updateProjectSchema = updateEpisodeSchema;
export type CreateProjectInput = CreateEpisodeInput;
export type UpdateProjectInput = UpdateEpisodeInput;
