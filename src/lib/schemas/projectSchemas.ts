import { z } from "zod";

/**
 * Default values for new project creation
 */
export const PROJECT_DEFAULTS = {
    ttsModel: "volcengine" as const,
    imageGenModel: "doubao" as const,
    videoModel: "volcengine-seedance" as const,
    targetDuration: 180, // 3 minutes
    videoGenerationConfig: { enableModelAudio: true },
} as const;

/**
 * Zod schema for project creation
 */
export const createProjectSchema = z.object({
    name: z.string().min(1, "项目名称不能为空").max(100),
    description: z.string().max(500).optional(),
    representationType: z.enum(["comic", "live_action", "anime", "illustration", "three_d"]),
    stylePreset: z.string().optional().nullable(),
    styleDetail: z.string().optional().nullable(),
    seriesId: z.string().cuid().optional().nullable(),
    episodeNumber: z.number().int().min(1).optional().default(1),
    ttsModel: z.enum(["volcengine", "gemini"]).optional().default(PROJECT_DEFAULTS.ttsModel),
    imageGenModel: z.enum(["gemini", "doubao"]).optional().default(PROJECT_DEFAULTS.imageGenModel),
    targetDuration: z.number().min(30).max(600).optional().default(PROJECT_DEFAULTS.targetDuration),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;

/**
 * Zod schema for project updates
 */
export const updateProjectSchema = z.object({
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

export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
