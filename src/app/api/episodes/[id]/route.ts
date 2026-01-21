import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import { deletePublicFile } from "@/lib/image/operations";
import {
    getEpisodeId,
    handleApiError,
    successResponse,
    notFoundResponse,
    noContentResponse,
    errorResponse,
} from "@/lib/api/utils";
import { transformCharacters } from "@/lib/characters/utils";
import {
    referenceImagesQuery,
    sceneReferenceImageSelect,
    generationsQuery,
    selectedImageGenerationSelect,
    selectedGenerationSelect,
    panelSelect,
} from "@/lib/infra/queryBuilders";
import { getAllModels } from "@/lib/models/registry";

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
    singleClipMode: z.boolean().optional(),
}).nullable();

// Helper to parse production locks
interface ProductionLocks {
    imageGenModel?: string;
    videoModel?: string;
    imageResolution?: string;
    highFidelityMode?: boolean;
    lockSingleClipMode?: boolean;
}

function parseProductionLocks(raw: string | null | undefined): ProductionLocks | null {
    if (!raw) return null;
    try {
        return JSON.parse(raw) as ProductionLocks;
    } catch {
        return null;
    }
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
    ttsModel: z.enum(["volcengine", "gemini", "qwen3-tts-flash"]).optional(), // TTS model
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
    referenceStrategy: z.enum(["SINGLE_FRAME", "SMART_GRID"]).optional(), // Reference image strategy for video generation
});

function parseEpisodeConfigFields(episode: unknown) {
    let narratorVoiceConfig = null;
    let videoGenerationConfig = null;
    let audioDirectorPlan = null;
    let sanitizationConfig = null;

    const episodeWithNarrator = episode as { narratorVoiceConfig?: string | null };
    if (episodeWithNarrator.narratorVoiceConfig) {
        if (typeof episodeWithNarrator.narratorVoiceConfig === "string") {
            try {
                narratorVoiceConfig = JSON.parse(episodeWithNarrator.narratorVoiceConfig);
            } catch {
                console.warn("Failed to parse narratorVoiceConfig");
            }
        } else {
            narratorVoiceConfig = episodeWithNarrator.narratorVoiceConfig;
        }
    }

    const episodeWithVideoConfig = episode as { videoGenerationConfig?: string | null };
    if (episodeWithVideoConfig.videoGenerationConfig) {
        if (typeof episodeWithVideoConfig.videoGenerationConfig === "string") {
            try {
                videoGenerationConfig = JSON.parse(episodeWithVideoConfig.videoGenerationConfig);
            } catch {
                console.warn("Failed to parse videoGenerationConfig");
            }
        } else {
            videoGenerationConfig = episodeWithVideoConfig.videoGenerationConfig;
        }
    }

    const episodeWithAudioDirector = episode as { audioDirectorPlan?: string | null };
    if (episodeWithAudioDirector.audioDirectorPlan) {
        if (typeof episodeWithAudioDirector.audioDirectorPlan === "string") {
            try {
                audioDirectorPlan = JSON.parse(episodeWithAudioDirector.audioDirectorPlan);
            } catch {
                console.warn("Failed to parse audioDirectorPlan");
            }
        } else {
            audioDirectorPlan = episodeWithAudioDirector.audioDirectorPlan;
        }
    }

    const episodeWithSanitization = episode as { sanitizationConfig?: string | null };
    if (episodeWithSanitization.sanitizationConfig) {
        if (typeof episodeWithSanitization.sanitizationConfig === "string") {
            try {
                sanitizationConfig = JSON.parse(episodeWithSanitization.sanitizationConfig);
            } catch {
                console.warn("Failed to parse sanitizationConfig");
            }
        } else {
            sanitizationConfig = episodeWithSanitization.sanitizationConfig;
        }
    }

    return { narratorVoiceConfig, videoGenerationConfig, audioDirectorPlan, sanitizationConfig };
}

// GET /api/episodes/[id] - Get episode details
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const id = await getEpisodeId(params);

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
                                panels: {
                                    select: {
                                        id: true,
                                        imageUrl: true,
                                        action: true,
                                        emotion: true,
                                        cameraType: true,
                                        dialogue: true,
                                        narration: true,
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
                        referenceImages: {
                            select: {
                                id: true,
                                characterId: true,
                                imageUrl: true,
                                thumbnailUrl: true,
                                imageType: true,
                                isConfirmed: true,
                                createdAt: true,
                                // Exclude imageData (binary data)
                            },
                            orderBy: { createdAt: "desc" },
                            take: 5, // Limit to 5 most recent reference images
                        },
                        seriesCharacter: true
                    },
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
                        generations: generationsQuery(10),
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
                        items: true,
                        seriesItem: true,
                    },
                },
            },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        const { narratorVoiceConfig, videoGenerationConfig, audioDirectorPlan, sanitizationConfig } = parseEpisodeConfigFields(episode);
        const storyWithScript = episode.story || null;

        const transformedEpisode = {
            ...episode,
            story: storyWithScript,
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
        const body = await request.json();
        const validatedData = updateEpisodeSchema.parse(body);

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
        if (existingEpisode.series?.productionLocks) {
            const locks = parseProductionLocks(existingEpisode.series.productionLocks);
            if (locks) {
                const lockedFields: string[] = [];

                if (locks.imageGenModel && validatedData.imageGenModel !== undefined) {
                    lockedFields.push("imageGenModel");
                }
                if (locks.videoModel && validatedData.videoModel !== undefined) {
                    lockedFields.push("videoModel");
                }

                // Check for singleClipMode lock inside videoGenerationConfig
                if (locks.lockSingleClipMode && validatedData.videoGenerationConfig !== undefined) {
                    // Check if the update actually contains singleClipMode
                    if (validatedData.videoGenerationConfig && validatedData.videoGenerationConfig.singleClipMode !== undefined) {
                        lockedFields.push("singleClipMode");
                    }
                }

                // Note: imageResolution and highFidelityMode are checked if they were in the schema
                // Currently not in updateEpisodeSchema, but can be added later

                if (lockedFields.length > 0) {
                    return errorResponse(
                        `以下字段被系列锁定，无法修改: ${lockedFields.join(", ")}`,
                        403
                    );
                }
            }
        }

        // Validate imageGenModel exists in registry if provided
        if (validatedData.imageGenModel !== undefined) {
            const allModels = getAllModels();
            const imageModels = allModels.filter(m => m.type === "image");
            const modelExists = imageModels.some(m => m.id === validatedData.imageGenModel);
            if (!modelExists) {
                return errorResponse(
                    `无效的图像生成模型: ${validatedData.imageGenModel}`,
                    400
                );
            }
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

        // Serialize narratorVoiceConfig and others to JSON string for storage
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
                                panels: {
                                    select: {
                                        id: true,
                                        imageUrl: true,
                                        action: true,
                                        emotion: true,
                                        cameraType: true,
                                        dialogue: true,
                                        narration: true,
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
                        referenceImages: referenceImagesQuery(5),
                    },
                },
                panels: {
                    orderBy: { order: "asc" },
                    include: {
                        generations: generationsQuery(10, "attemptNumber"),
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
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const id = await getEpisodeId(params);

        // Get episode to check for thumbnail
        const episode = await prisma.episode.findUnique({
            where: { id },
            select: { thumbnailUrl: true },
        });

        // Delete thumbnail file if exists
        if (episode?.thumbnailUrl?.startsWith("/")) {
            try {
                await deletePublicFile(episode.thumbnailUrl);
            } catch (fileError) {
                console.error("Failed to delete thumbnail file:", fileError);
            }
        }

        await prisma.episode.delete({ where: { id } });

        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete episode");
    }
}
