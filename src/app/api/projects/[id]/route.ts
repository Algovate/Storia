import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { z } from "zod";
import { deletePublicFile } from "@/lib/imageOperations";
import {
    getProjectId,
    handleApiError,
    successResponse,
    notFoundResponse,
    noContentResponse,
    errorResponse,
} from "@/lib/apiUtils";
import { transformCharacters } from "@/lib/characterUtils";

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
}).nullable();

// Helper to parse production locks
interface ProductionLocks {
    imageGenModel?: string;
    videoModel?: string;
    imageResolution?: string;
    highFidelityMode?: boolean;
}

function parseProductionLocks(raw: string | null | undefined): ProductionLocks | null {
    if (!raw) return null;
    try {
        return JSON.parse(raw) as ProductionLocks;
    } catch {
        return null;
    }
}

const updateProjectSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional(),
    status: z.enum(["INIT", "STORY_READY", "REF_READY", "GENERATING", "VERIFYING", "DONE"]).optional(),
    representationType: z.enum(["comic", "live_action", "anime", "illustration", "three_d"]).optional(),
    stylePreset: z.string().optional().nullable(),
    styleDetail: z.string().optional().nullable(),
    aspectRatio: z.string().optional(), // Aspect ratio for all panels (e.g., "16:9", "1:1", "9:16")
    videoModel: z.string().optional(), // Video generation model (e.g., "local-ffmpeg", "volcengine-v2")
    imageGenModel: z.enum(["gemini", "doubao"]).optional(), // Image generation model
    seriesId: z.string().cuid().optional().nullable(),
    episodeNumber: z.number().int().min(1).optional(),
    globalNegativePrompt: z.string().optional(), // Negative prompt
    skipConsistencyCheck: z.boolean().optional(), // Project-level quality check toggle
    targetDuration: z.number().min(30).max(600).optional(), // Target video duration in seconds
    audioDirectorAutoGenerateBgm: z.boolean().optional(), // Auto-generate BGM after audio director analysis
    narratorVoiceConfig: voiceConfigSchema.optional(), // Project narrator voice config
    narrationPreference: z.enum(["auto", "low", "none"]).optional(),
    videoGenerationConfig: videoGenerationConfigSchema.optional(), // Project video config
});

function parseProjectConfigFields(project: unknown) {
    let narratorVoiceConfig = null;
    let videoGenerationConfig = null;
    let audioDirectorPlan = null;

    const projectWithNarrator = project as { narratorVoiceConfig?: string | null };
    if (projectWithNarrator.narratorVoiceConfig) {
        if (typeof projectWithNarrator.narratorVoiceConfig === "string") {
            try {
                narratorVoiceConfig = JSON.parse(projectWithNarrator.narratorVoiceConfig);
            } catch {
                console.warn("Failed to parse narratorVoiceConfig");
            }
        } else {
            narratorVoiceConfig = projectWithNarrator.narratorVoiceConfig;
        }
    }

    const projectWithVideoConfig = project as { videoGenerationConfig?: string | null };
    if (projectWithVideoConfig.videoGenerationConfig) {
        if (typeof projectWithVideoConfig.videoGenerationConfig === "string") {
            try {
                videoGenerationConfig = JSON.parse(projectWithVideoConfig.videoGenerationConfig);
            } catch {
                console.warn("Failed to parse videoGenerationConfig");
            }
        } else {
            videoGenerationConfig = projectWithVideoConfig.videoGenerationConfig;
        }
    }

    const projectWithAudioDirector = project as { audioDirectorPlan?: string | null };
    if (projectWithAudioDirector.audioDirectorPlan) {
        if (typeof projectWithAudioDirector.audioDirectorPlan === "string") {
            try {
                audioDirectorPlan = JSON.parse(projectWithAudioDirector.audioDirectorPlan);
            } catch {
                console.warn("Failed to parse audioDirectorPlan");
            }
        } else {
            audioDirectorPlan = projectWithAudioDirector.audioDirectorPlan;
        }
    }

    return { narratorVoiceConfig, videoGenerationConfig, audioDirectorPlan };
}

// GET /api/projects/[id] - Get project details
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const id = await getProjectId(params);

        const project = await prisma.project.findUnique({
            where: { id },
            include: {
                series: true,
                story: {
                    include: {
                        scenes: {
                            orderBy: { order: "asc" },
                            include: {
                                seriesLocation: true,
                                referenceImage: true,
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
                    include: { referenceImage: true, seriesCharacter: true },
                },
                panels: {
                    orderBy: { order: "asc" },
                    include: {
                        generations: {
                            orderBy: { attemptNumber: "desc" },
                        },
                    },
                },
            },
        });

        if (!project) {
            return notFoundResponse("Project");
        }

        const { narratorVoiceConfig, videoGenerationConfig, audioDirectorPlan } = parseProjectConfigFields(project);

        const transformedProject = {
            ...project,
            characters: transformCharacters(project.characters),
            narratorVoiceConfig,
            videoGenerationConfig,
            audioDirectorPlan,
        };

        return successResponse(transformedProject);
    } catch (error) {
        return handleApiError(error, "fetch project");
    }
}

// PATCH /api/projects/[id] - Update project
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const id = await getProjectId(params);
        const body = await request.json();
        const validatedData = updateProjectSchema.parse(body);

        // Get project with series info to check production locks
        const existingProject = await prisma.project.findUnique({
            where: { id },
            include: {
                series: {
                    select: { productionLocks: true },
                },
            },
        });

        if (!existingProject) {
            return notFoundResponse("Project");
        }

        // Check production locks from series
        if (existingProject.series?.productionLocks) {
            const locks = parseProductionLocks(existingProject.series.productionLocks);
            if (locks) {
                const lockedFields: string[] = [];

                if (locks.imageGenModel && validatedData.imageGenModel !== undefined) {
                    lockedFields.push("imageGenModel");
                }
                if (locks.videoModel && validatedData.videoModel !== undefined) {
                    lockedFields.push("videoModel");
                }

                // Note: imageResolution and highFidelityMode are checked if they were in the schema
                // Currently not in updateProjectSchema, but can be added later

                if (lockedFields.length > 0) {
                    return errorResponse(
                        `以下字段被系列锁定，无法修改: ${lockedFields.join(", ")}`,
                        403
                    );
                }
            }
        }

        const targetSeriesId = validatedData.seriesId ?? existingProject.seriesId;
        const targetEpisodeNumber = validatedData.episodeNumber ?? existingProject.episodeNumber ?? 1;
        if (targetSeriesId && targetEpisodeNumber) {
            const conflict = await prisma.project.findFirst({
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

        await prisma.project.update({
            where: { id },
            data: dataToUpdate,
        });

        const project = await prisma.project.findUnique({
            where: { id },
            include: {
                series: true,
                story: {
                    include: {
                        scenes: {
                            orderBy: { order: "asc" },
                            include: {
                                referenceImage: true,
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
                    include: { referenceImage: true },
                },
                panels: {
                    orderBy: { order: "asc" },
                    include: {
                        generations: {
                            orderBy: { attemptNumber: "desc" },
                        },
                    },
                },
            },
        });

        if (!project) {
            return notFoundResponse("Project");
        }

        const { narratorVoiceConfig, videoGenerationConfig, audioDirectorPlan } = parseProjectConfigFields(project);
        return successResponse({
            ...project,
            characters: transformCharacters(project.characters),
            narratorVoiceConfig,
            videoGenerationConfig,
            audioDirectorPlan,
        });
    } catch (error) {
        return handleApiError(error, "update project");
    }
}

// DELETE /api/projects/[id] - Delete project
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const id = await getProjectId(params);

        // Get project to check for thumbnail
        const project = await prisma.project.findUnique({
            where: { id },
            select: { thumbnailUrl: true },
        });

        // Delete thumbnail file if exists
        if (project?.thumbnailUrl?.startsWith("/")) {
            try {
                await deletePublicFile(project.thumbnailUrl);
            } catch (fileError) {
                console.error("Failed to delete thumbnail file:", fileError);
            }
        }

        await prisma.project.delete({ where: { id } });

        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete project");
    }
}
