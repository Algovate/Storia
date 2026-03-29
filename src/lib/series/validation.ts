import { z } from "zod";
import { DEFAULT_PANELING_STRATEGY, PANELING_STRATEGY_VALUES } from "@/lib/story/panelingStrategy";

/**
 * Zod schema for a value that can be a JSON string or an object.
 * Typical for Prisma Json fields.
 */
const jsonish = z.union([z.string(), z.record(z.any()), z.array(z.any())]).optional().nullable();

export const createSeriesSchema = z.object({
    name: z.string().min(1, "系列名称不能为空").max(100),
    description: z.string().max(1000).optional().nullable(),
    stylePreset: z.string().optional().default("vivid"),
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
    }).optional().nullable(),
    productionStrategy: z.string().optional().nullable(),
    targetDuration: z.number().int().min(5).max(3600).optional().nullable(),
    aspectRatio: z.string().optional().nullable(),
});

export const updateSeriesSchema = createSeriesSchema.partial();

export type CreateSeriesInput = z.infer<typeof createSeriesSchema>;
export type UpdateSeriesInput = z.infer<typeof updateSeriesSchema>;

export const createSeriesCharacterSchema = z.object({
    name: z.string().min(1).max(100),
    description: z.string().max(1000).optional().nullable(),
    appearance: z.string().min(1),
    clothing: z.string().min(1),
    colors: z.string().min(1),
    personality: z.string().optional().nullable(),
    gender: z.string().optional().nullable(),
    ageRange: z.string().optional().nullable(),
    storyRole: z.string().optional().nullable(),
    voiceConfig: jsonish,
});

export const updateSeriesCharacterSchema = createSeriesCharacterSchema.partial().extend({
    defaultFormId: z.string().optional().nullable(),
});

export type CreateSeriesCharacterInput = z.infer<typeof createSeriesCharacterSchema>;
export type UpdateSeriesCharacterInput = z.infer<typeof updateSeriesCharacterSchema>;

export const createSeriesLocationSchema = z.object({
    name: z.string().min(1).max(100),
    description: z.string().max(1000).optional().nullable(),
    setting: z.string().max(1000).optional().nullable(),
    mood: z.string().max(200).optional().nullable(),
    imageUrl: z.string().optional().nullable(),
    thumbnailUrl: z.string().optional().nullable(),
});

export const updateSeriesLocationSchema = createSeriesLocationSchema.partial();

export type CreateSeriesLocationInput = z.infer<typeof createSeriesLocationSchema>;
export type UpdateSeriesLocationInput = z.infer<typeof updateSeriesLocationSchema>;

export const createSeriesItemSchema = z.object({
    name: z.string().min(1).max(100),
    description: z.string().max(1000).optional().nullable(),
    category: z.string().optional().nullable(),
    imageUrl: z.string().optional().nullable(),
    thumbnailUrl: z.string().optional().nullable(),
});

export const updateSeriesItemSchema = createSeriesItemSchema.partial();

export type CreateSeriesItemInput = z.infer<typeof createSeriesItemSchema>;
export type UpdateSeriesItemInput = z.infer<typeof updateSeriesItemSchema>;

export const createSeriesStoryTemplateSchema = z.object({
    name: z.string().min(1, "Name is required"),
    description: z.string().optional(),
    structure: z.any().optional(),
    requiredCharacters: z.array(z.string()).optional(),
    forbiddenElements: z.array(z.string()).optional(),
    toneGuidance: z.string().optional(),
    lengthGuidance: z.string().optional(),
    genre: z.string().optional(),
    examplePrompt: z.string().optional(),
});

export const updateSeriesStoryTemplateSchema = createSeriesStoryTemplateSchema.partial();

export type CreateSeriesStoryTemplateInput = z.infer<typeof createSeriesStoryTemplateSchema>;
export type UpdateSeriesStoryTemplateInput = z.infer<typeof updateSeriesStoryTemplateSchema>;
