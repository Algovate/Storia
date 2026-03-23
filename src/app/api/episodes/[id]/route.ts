import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import { deleteEpisodeAndCleanup } from "@/lib/episodes/deleteEpisode";
import {
    getEpisodeId,
    handleApiError,
    successResponse,
    notFoundResponse,
    noContentResponse,
    errorResponse,
} from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import { transformCharacters } from "@/lib/characters/utils";
import {
    sceneReferenceImageSelect,
    generationsQuery,
    selectedImageGenerationSelect,
    selectedGenerationSelect,
    panelSelect,
} from "@/lib/infra/queryBuilders";
import { getAllModels } from "@/lib/models/registry";
import { getEffectiveModel } from "@/lib/config/loader";
import { parseProductionLocks } from "@/lib/utils/productionLocks";

// VoiceConfig schema for narrator voice configuration
const voiceConfigSchema = z.object({
    voiceId: z.string(),
    timbre: z.enum(["light", "thick"]).optional(),
    speed: z.enum(["slow", "normal", "fast"]).optional(),
    emotionVariation: z.boolean().optional(),
    speechHabits: z.string().optional(),
}).nullable();

const videoGenerationConfigSchema = z.object({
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

// Helper to parse JSON config fields from database
function parseJsonField<T>(value: string | T | null | undefined): T | null {
    if (!value) return null;
    if (typeof value === "string") {
        try {
            return JSON.parse(value) as T;
        } catch {
            console.warn("Failed to parse JSON field");
            return null;
        }
    }
    return value as T;
}


const updateEpisodeSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional(),
    status: z.enum(["INIT", "STORY_READY", "REF_READY", "GENERATING", "VERIFYING", "DONE"]).optional(),
    representationType: z.enum(["comic", "live_action", "anime", "illustration", "three_d"]).optional(),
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
    // autoExpandAction is deprecated - removed (ignored if provided for backward compatibility)
    targetDuration: z.number().min(30).max(600).optional(), // Target video duration in seconds
    audioDirectorAutoGenerateBgm: z.boolean().optional(), // Auto-generate BGM after audio director analysis
    narratorVoiceConfig: voiceConfigSchema.optional(), // Episode narrator voice config
    narrationPreference: z.enum(["auto", "low", "none"]).optional(),
    videoGenerationConfig: videoGenerationConfigSchema.optional(), // Episode video config
    sandiaoMode: z.boolean().optional(), // Long-strip comedy format
    sanitizationConfig: z.object({
        enableLazySanitize: z.boolean().optional(),
        minLength: z.number().int().min(0).optional(),
        enabled: z.boolean().optional(),
        whitelistEnabled: z.boolean().optional(),
    }).optional().nullable(), // Episode sanitization config
    referenceStrategy: z.enum(["SINGLE_FRAME", "SMART_GRID", "OMNI_REF", "MULTI_REFERENCE"]).optional(), // Legacy reference strategy (兼容字段)
    productionStrategy: z.string().optional(), // Production strategy (e.g., "cost-saving")
    styleReferenceImages: z.string().nullable().optional(), // JSON: array of image URLs (priority > Series)
    videoMode: z.enum(["dialogue", "narrative"]).optional(), // Narrative mode: dialogue(剧情) | narrative(解说)
}).strip(); // Strip unknown fields (safer for PATCH endpoints)

interface EpisodeConfigFields {
    narratorVoiceConfig?: string | null;
    videoGenerationConfig?: string | null;
    audioDirectorPlan?: string | null;
    sanitizationConfig?: string | null;
}

function parseEpisodeConfigFields(episode: EpisodeConfigFields): {
    narratorVoiceConfig: unknown;
    videoGenerationConfig: unknown;
    audioDirectorPlan: unknown;
    sanitizationConfig: unknown;
} {
    return {
        narratorVoiceConfig: parseJsonField(episode.narratorVoiceConfig),
        videoGenerationConfig: parseJsonField(episode.videoGenerationConfig),
        audioDirectorPlan: parseJsonField(episode.audioDirectorPlan),
        sanitizationConfig: parseJsonField(episode.sanitizationConfig),
    };
}

interface ProductionLocks {
    imageGenModel?: boolean;
    videoModel?: boolean;
    lockGenerationEngine?: boolean;
}

/**
 * Validate production locks and return list of locked fields being updated
 */
function validateProductionLocks(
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

    // Check for generationEngine lock inside videoGenerationConfig
    if (locks.lockGenerationEngine && validatedData.videoGenerationConfig !== undefined) {
        if (validatedData.videoGenerationConfig?.generationEngine !== undefined) {
            lockedFields.push("generationEngine");
        }
    }

    return lockedFields;
}

/**
 * Validate and migrate imageGenModel if provided
 * Returns error response if validation fails, null if successful
 */
function validateAndMigrateImageModel(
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

/**
 * Serialize config fields to JSON strings for database storage
 */
function serializeConfigFields(
    validatedData: z.infer<typeof updateEpisodeSchema>
): Record<string, unknown> {
    const dataToUpdate: Record<string, unknown> = { ...validatedData };

    if (validatedData.narratorVoiceConfig !== undefined) {
        dataToUpdate.narratorVoiceConfig = validatedData.narratorVoiceConfig
            ? JSON.stringify(validatedData.narratorVoiceConfig)
            : null;
    }

    if (validatedData.videoGenerationConfig !== undefined) {
        dataToUpdate.videoGenerationConfig = validatedData.videoGenerationConfig
            ? JSON.stringify(validatedData.videoGenerationConfig)
            : null;
    }

    if (validatedData.sanitizationConfig !== undefined) {
        dataToUpdate.sanitizationConfig = validatedData.sanitizationConfig
            ? JSON.stringify(validatedData.sanitizationConfig)
            : null;
    }

    return dataToUpdate;
}

// GET /api/episodes/[id] - Get episode details
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const id = await getEpisodeId(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(id);
        if (authResult instanceof NextResponse) return authResult;

        const episode = await prisma.episode.findUnique({
            where: { id },
            include: {
                series: {
                    include: {
                        items: true
                    }
                },
                story: {
                    include: {
                        scenes: {
                            orderBy: { order: "asc" },
                            include: {
                                referenceImage: {
                                    select: sceneReferenceImageSelect,
                                },
                                shots: {
                                    orderBy: { order: "asc" },
                                },
                                panels: {
                                    select: {
                                        id: true,
                                        imageUrl: true,
                                        action: true,
                                        emotion: true,
                                        cameraType: true,
                                        dialogue: true,

                                        shotReason: true,
                                        evidenceRefs: true,
                                        charactersOnScreen: true,
                                    },
                                    orderBy: { order: "asc" },
                                },
                            },
                        },
                    },
                },
                characters: {
                    include: {
                        defaultForm: true,
                        seriesCharacter: true,
                        forms: {
                            orderBy: [
                                { order: "asc" },
                                { name: "asc" },
                            ],
                        },
                    } as any,
                },
                items: {
                    include: {
                        seriesItem: true
                    },
                },
                panels: {
                    orderBy: { order: "asc" },
                    select: {
                        ...panelSelect,
                        // Relations
                        // Note: generations removed - use /api/episodes/:id/panels/:panelId/generations instead
                        selectedImageGeneration: {
                            select: selectedImageGenerationSelect,
                        },
                        selectedVideoGeneration: {
                            select: selectedGenerationSelect,
                        },
                        selectedAiVideoGeneration: {
                            select: selectedGenerationSelect,
                        },
                        scene: {
                            include: {
                                episodeLocation: true,
                                referenceImage: {
                                    select: sceneReferenceImageSelect,
                                },
                            },
                        },
                        shots: {
                            orderBy: { order: "asc" },
                        },
                        items: true,
                        seriesItem: true,
                    },
                },
            },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Fetch associated brief info
        const brief = await prisma.episodeBrief.findFirst({
            where: { episodeId: id },
            select: {
                synopsis: true,
                goal: true,
                hook: true,
                cliffhanger: true,
            }
        });

        const { narratorVoiceConfig, videoGenerationConfig, audioDirectorPlan, sanitizationConfig } = parseEpisodeConfigFields(episode);
        const storyWithScript = episode.story || null;

        const transformedEpisode = {
            ...episode,
            story: storyWithScript,
            brief: brief || null,
            characters: transformCharacters(episode.characters),
            narratorVoiceConfig,
            videoGenerationConfig,
            audioDirectorPlan,
            sanitizationConfig,
        };

        return successResponse(transformedEpisode);
    } catch (error) {
        return handleApiError(error, "fetch episode");
    }
}

// PATCH /api/episodes/[id] - Update episode
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const id = await getEpisodeId(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(id);
        if (authResult instanceof NextResponse) return authResult;

        let body: unknown;
        try {
            body = await request.json();
        } catch (parseError) {
            console.error("Failed to parse request body:", parseError);
            return NextResponse.json(
                { error: "Invalid JSON in request body" },
                { status: 400 }
            );
        }

        // Use safeParse to get better error details
        const validationResult = updateEpisodeSchema.safeParse(body as Record<string, unknown>);
        if (!validationResult.success) {
            const errorDetails = validationResult.error.errors;
            const errorMessage = `Validation failed: ${errorDetails.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`;
            console.error("Episode update validation failed:", errorMessage);
            return NextResponse.json(
                {
                    error: errorMessage,
                    details: errorDetails,
                },
                { status: 400 }
            );
        }
        const validatedData = validationResult.data;

        // Get episode with series info to check production locks
        const existingEpisode = await prisma.episode.findUnique({
            where: { id },
            include: {
                series: {
                    select: { productionLocks: true },
                },
            },
        });

        if (!existingEpisode) {
            return notFoundResponse("Episode");
        }

        // Check production locks from series
        const lockedFields = validateProductionLocks(
            existingEpisode.series?.productionLocks,
            validatedData
        );
        if (lockedFields.length > 0) {
            return errorResponse(
                `以下字段被系列锁定，无法修改: ${lockedFields.join(", ")}`,
                403
            );
        }

        // Validate and migrate imageGenModel if provided
        const modelValidationError = validateAndMigrateImageModel(validatedData);
        if (modelValidationError) {
            return modelValidationError;
        }

        const targetSeriesId = validatedData.seriesId ?? existingEpisode.seriesId;
        const targetEpisodeNumber = validatedData.episodeNumber ?? existingEpisode.episodeNumber ?? 1;
        if (targetSeriesId && targetEpisodeNumber) {
            const conflict = await prisma.episode.findFirst({
                where: {
                    seriesId: targetSeriesId,
                    episodeNumber: targetEpisodeNumber,
                    NOT: { id },
                },
            });
            if (conflict) {
                return errorResponse("该剧集编号已存在", 409);
            }
        }

        // Serialize config fields to JSON strings for storage
        const dataToUpdate = serializeConfigFields(validatedData);

        await prisma.episode.update({
            where: { id },
            data: dataToUpdate,
        });

        const episode = await prisma.episode.findUnique({
            where: { id },
            include: {
                series: true,
                story: {
                    include: {
                        scenes: {
                            orderBy: { order: "asc" },
                            include: {
                                referenceImage: {
                                    select: sceneReferenceImageSelect,
                                },
                                shots: {
                                    orderBy: { order: "asc" },
                                },
                                panels: {
                                    select: {
                                        id: true,
                                        imageUrl: true,
                                        action: true,
                                        emotion: true,
                                        cameraType: true,
                                        dialogue: true,

                                        shotReason: true,
                                        evidenceRefs: true,
                                        charactersOnScreen: true,
                                    },
                                    orderBy: { order: "asc" },
                                },
                            },
                        },
                    },
                },
                characters: {
                    include: {
                        defaultForm: true,
                    } as any,
                },
                panels: {
                    orderBy: { order: "asc" },
                    include: {
                        generations: generationsQuery(10, "attemptNumber"),
                        shots: {
                            orderBy: { order: "asc" },
                        },
                    },
                },
            },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        const { narratorVoiceConfig, videoGenerationConfig, audioDirectorPlan, sanitizationConfig } = parseEpisodeConfigFields(episode);
        return successResponse({
            ...episode,
            characters: transformCharacters(episode.characters),
            narratorVoiceConfig,
            videoGenerationConfig,
            audioDirectorPlan,
            sanitizationConfig,
        });
    } catch (error) {
        return handleApiError(error, "update episode");
    }
}

// DELETE /api/episodes/[id] - Delete episode
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const id = await getEpisodeId(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(id);
        if (authResult instanceof NextResponse) return authResult;

        await deleteEpisodeAndCleanup(id);

        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete episode");
    }
}
