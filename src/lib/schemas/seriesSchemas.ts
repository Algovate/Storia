import { z } from "zod";
import { DEFAULT_PANELING_STRATEGY, PANELING_STRATEGY_VALUES } from "@/lib/story/panelingStrategy";


const jsonish = z.union([z.string(), z.record(z.any())]).optional().nullable();

export const createSeriesSchema = z.object({
    name: z.string().min(1, "系列名称不能为空").max(100),
    description: z.string().max(500).optional().nullable(),
    stylePreset: z.string().optional().default("toy_plastic"),
    styleDetail: z.string().optional().nullable(),
    globalNegativePrompt: z.string().optional().nullable(),
    consistencyProfile: jsonish,
    bgmConfig: jsonish,
    narratorVoiceConfig: jsonish,
    ttsModel: z.string().optional().nullable(),
    colorPalette: jsonish,
    lightingStyle: z.string().optional().nullable(),
    textureStyle: z.string().optional().nullable(),
    dialogueRules: jsonish,
    propsConfig: jsonish,
    cinematicStyle: z.string().optional().nullable(),
    soraGenerationStyle: z.string().optional().default("NARRATIVE_CINEMA"),
    terminology: jsonish,
    toneGuideline: z.string().optional().nullable(),
    productionLocks: jsonish,
    qaChecks: jsonish,
    imageResolution: z.string().optional().nullable(),
    imageGenModel: z.string().optional().nullable(),
    referenceImageGenModel: z.string().optional().nullable(),
    imageEditModel: z.string().optional().nullable(),


    highFidelityMode: z.boolean().optional().default(false),
    videoModel: z.string().optional().nullable(),
    representationType: z.enum(["comic", "live_action", "anime", "illustration", "three_d"]).optional().default("three_d"),
    panelingStrategy: z.enum(PANELING_STRATEGY_VALUES).optional().default(DEFAULT_PANELING_STRATEGY),
    sanitizationConfig: z.object({
        enableLazySanitize: z.boolean().optional(),
        minLength: z.number().int().min(0).optional(),
        enabled: z.boolean().optional(),
        whitelistEnabled: z.boolean().optional(),
    }).optional().nullable(), // Series sanitization config
    productionStrategy: z.string().optional().nullable(), // Added productionStrategy
    targetDuration: z.number().int().min(30).max(600).optional().nullable(), // Target duration in seconds
    aspectRatio: z.string().optional().nullable(), // Aspect ratio (e.g., "16:9")
});

export type CreateSeriesInput = z.infer<typeof createSeriesSchema>;

export const updateSeriesSchema = createSeriesSchema.partial();

export type UpdateSeriesInput = z.infer<typeof updateSeriesSchema>;

export const createSeriesCharacterSchema = z.object({
    name: z.string().min(1).max(100),
    description: z.string().max(500).optional().nullable(),
    appearance: z.string().min(1),
    clothing: z.string().min(1),
    colors: z.string().min(1),
    personality: z.string().optional().nullable(),
    gender: z.string().optional().nullable(),
    ageRange: z.string().optional().nullable(),
    storyRole: z.string().optional().nullable(),
    voiceConfig: jsonish,
    imageUrl: z.string().optional().nullable(),
    thumbnailUrl: z.string().optional().nullable(),
});

export const updateSeriesCharacterSchema = createSeriesCharacterSchema.partial().extend({
    // Allow forms array to be passed (will be ignored by the API, managed separately)
    forms: z.array(z.any()).optional(),
    defaultFormId: z.string().optional().nullable(),
});

export type CreateSeriesCharacterInput = z.infer<typeof createSeriesCharacterSchema>;
export type UpdateSeriesCharacterInput = z.infer<typeof updateSeriesCharacterSchema>;

export const createSeriesLocationSchema = z.object({
    name: z.string().min(1).max(100),
    description: z.string().max(500).optional().nullable(),
    setting: z.string().max(500).optional().nullable(),
    mood: z.string().max(200).optional().nullable(),
    imageUrl: z.string().optional().nullable(),
    thumbnailUrl: z.string().optional().nullable(),
});

export const updateSeriesLocationSchema = createSeriesLocationSchema.partial();

export type CreateSeriesLocationInput = z.infer<typeof createSeriesLocationSchema>;
export type UpdateSeriesLocationInput = z.infer<typeof updateSeriesLocationSchema>;

export const createSeriesItemSchema = z.object({
    name: z.string().min(1).max(100),
    description: z.string().max(500).optional().nullable(),
    category: z.string().max(50).optional().nullable(),
    imageUrl: z.string().optional().nullable(),
    thumbnailUrl: z.string().optional().nullable(),
});

export const updateSeriesItemSchema = createSeriesItemSchema.partial();

export type CreateSeriesItemInput = z.infer<typeof createSeriesItemSchema>;
export type UpdateSeriesItemInput = z.infer<typeof updateSeriesItemSchema>;
