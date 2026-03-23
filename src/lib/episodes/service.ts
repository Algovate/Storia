import prisma from "@/lib/infra/db";
import {
    sceneReferenceImageSelect,
    selectedImageGenerationSelect,
    selectedGenerationSelect,
    panelSelect,
} from "@/lib/infra/queryBuilders";
import { transformCharacters } from "@/lib/characters/utils";

// Helper to parse JSON config fields from database
export function parseJsonField<T>(value: string | T | null | undefined): T | null {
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

interface EpisodeConfigFields {
    narratorVoiceConfig?: string | null;
    videoGenerationConfig?: string | null;
    audioDirectorPlan?: string | null;
    sanitizationConfig?: string | null;
}

export function parseEpisodeConfigFields(episode: EpisodeConfigFields) {
    return {
        narratorVoiceConfig: parseJsonField(episode.narratorVoiceConfig),
        videoGenerationConfig: parseJsonField(episode.videoGenerationConfig),
        audioDirectorPlan: parseJsonField(episode.audioDirectorPlan),
        sanitizationConfig: parseJsonField(episode.sanitizationConfig),
    };
}

/**
 * Fetch a full episode with all relations and parsed config fields
 */
export async function findEpisodeById(id: string) {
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

    if (!episode) return null;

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

    const parsedConfigs = parseEpisodeConfigFields(episode);

    return {
        ...episode,
        story: episode.story || null,
        brief: brief || null,
        characters: transformCharacters(episode.characters),
        ...parsedConfigs,
    };
}
