import type { Prisma } from "@prisma/client";

/**
 * Query builders for optimized Prisma queries
 * These builders exclude binary data (imageData) and large fields to reduce response size
 */

/**
 * ReferenceImage select - excludes imageData (binary data) for performance
 */
export const referenceImageSelect = {
    id: true,
    characterId: true,
    imageUrl: true,
    thumbnailUrl: true,
    imageType: true,
    isConfirmed: true,
    createdAt: true,
    // Exclude imageData (binary data) - use imageUrl to load from filesystem
} as const;

/**
 * ReferenceImages query with select and ordering
 * @param take - Optional limit on number of images (default: 5)
 */
export function referenceImagesQuery(take?: number) {
    return {
        select: referenceImageSelect,
        orderBy: { createdAt: "desc" as const },
        ...(take !== undefined ? { take } : {}),
    } as const;
}

/**
 * SceneReferenceImage select - excludes imageData (binary data)
 */
export const sceneReferenceImageSelect = {
    id: true,
    sceneId: true,
    imageUrl: true,
    thumbnailUrl: true,
    isConfirmed: true,
    createdAt: true,
    // Exclude imageData (binary data) for performance
} as const;

/**
 * GenerationHistory select - excludes imageData, prompt, metadata (large fields)
 */
export const generationHistorySelect = {
    id: true,
    attemptNumber: true,
    generationType: true,
    imageUrl: true,
    videoUrl: true,
    aiVideoUrl: true,
    videoDuration: true,
    videoModel: true,
    status: true,
    errorMessage: true,
    similarityScore: true,
    createdAt: true,
    // Exclude imageData, prompt, metadata (large fields)
} as const;

/**
 * Generations query with select, ordering, and limit
 * @param take - Number of generations to return (default: 10)
 * @param orderBy - Ordering field (default: "createdAt")
 */
export function generationsQuery(take: number = 10, orderBy: "createdAt" | "attemptNumber" = "createdAt") {
    return {
        select: generationHistorySelect,
        orderBy: orderBy === "createdAt" ? { createdAt: "desc" as const } : { attemptNumber: "desc" as const },
        take,
    } as const;
}

/**
 * Selected generation query (for selectedImageGeneration, selectedVideoGeneration, selectedAiVideoGeneration)
 * Excludes imageData but includes all necessary fields
 */
export const selectedGenerationSelect = {
    id: true,
    attemptNumber: true,
    generationType: true,
    imageUrl: true,
    videoUrl: true,
    aiVideoUrl: true,
    videoDuration: true,
    videoModel: true,
    status: true,
    createdAt: true,
    // Exclude imageData (binary data)
} as const;

/**
 * Selected image generation query (lighter version without video fields)
 */
export const selectedImageGenerationSelect = {
    id: true,
    attemptNumber: true,
    generationType: true,
    imageUrl: true,
    videoUrl: true,
    aiVideoUrl: true,
    status: true,
    createdAt: true,
    // Exclude imageData (binary data)
} as const;

/**
 * Panel select - excludes imageData and large fields
 * Note: keyframes is included as it may be needed for frontend display
 */
export const panelSelect = {
    // Core fields
    id: true,
    episodeId: true,
    sceneId: true,
    order: true,
    action: true,
    emotion: true,
    cameraType: true,
    cameraAngle: true,
    dialogue: true,
    narration: true,
    imageUrl: true,
    // Exclude imageData (binary data)
    status: true,
    errorMessage: true,
    // Action Comic Mode fields
    actionSemantic: true,
    fxConfig: true,
    sfxConfig: true,
    // Cinematic Parameters
    timeOfDay: true,
    focalLength: true,
    depthOfField: true,
    startFrameDescription: true,
    // Audio/Video Generation
    audioUrl: true,
    videoUrl: true,
    aiVideoUrl: true,
    // Video Director Config
    videoDuration: true,
    targetVideoDuration: true,
    rawGenerationDuration: true,
    editingBuffer: true,
    durationLocked: true,
    cameraMotion: true,
    transitionType: true,
    // Sound Design
    soundDesignSpec: true,
    // ShotSpec Layer - exclude large field: shotSpecJson
    // Note: shotTimeline and shotTimelinePlanJson are included for timeline display
    keyframes: true,
    motionPrompt: true,
    negativePrompt: true,
    videoModel: true,
    shotTimeline: true,
    shotTimelinePlanJson: true,
    shotTimelineGridImageUrl: true,
    shotTimelineUpdatedAt: true,
    shotTimelineGridUpdatedAt: true,
    // Timeline Control
    timelineStart: true,
    subtitleInTime: true,
    subtitleOutTime: true,
    // Evidence and constraints
    evidenceRefs: true,
    evidenceNote: true,
    shotReason: true,
    charactersOnScreen: true,
    characterConstraints: true,
    promptConstraints: true,
    rhythmTag: true,
    imagePrompt: true,
    // Selected generation IDs
    selectedImageGenerationId: true,
    selectedVideoGenerationId: true,
    selectedAiVideoGenerationId: true,
    createdAt: true,
    updatedAt: true,
} as const;

/**
 * Panel query with optimized relations
 * @param includeGenerations - Whether to include generations (default: true)
 * @param includeSelectedGenerations - Whether to include selected generations (default: true)
 * @param includeScene - Whether to include scene (default: true)
 * @param generationsTake - Number of generations to include (default: 10)
 */
export function panelQuery(options: {
    includeGenerations?: boolean;
    includeSelectedGenerations?: boolean;
    includeScene?: boolean;
    includeEpisode?: boolean;
    generationsTake?: number;
} = {}) {
    const {
        includeGenerations = true,
        includeSelectedGenerations = true,
        includeScene = true,
        includeEpisode = false,
        generationsTake = 10,
    } = options;

    const select: Prisma.PanelSelect = {
        ...panelSelect,
    };

    // Note: includeGenerations is deprecated - generations are now fetched separately via ArtifactHistory API
    // Keeping this for backward compatibility but it will return empty array if GenerationHistory is empty
    if (includeGenerations) {
        select.generations = generationsQuery(generationsTake);
    }

    if (includeSelectedGenerations) {
        select.selectedImageGeneration = {
            select: selectedImageGenerationSelect,
        };
        select.selectedVideoGeneration = {
            select: selectedGenerationSelect,
        };
        select.selectedAiVideoGeneration = {
            select: selectedGenerationSelect,
        };
    }

    if (includeScene) {
        select.scene = {
            select: {
                id: true,
                storyId: true,
                name: true,
                order: true,
                description: true,
                mood: true,
                // setting removed - location information is now in EpisodeLocation
                evidenceRefs: true,
                evidenceNote: true,
                sceneReason: true,
                createdAt: true,
                updatedAt: true,
                referenceImage: {
                    select: sceneReferenceImageSelect,
                },
                episodeLocation: true,
            },
        };
    }

    if (includeEpisode) {
        select.episode = {
            select: {
                id: true,
                name: true,
                characters: {
                    select: {
                        id: true,
                        episodeId: true,
                        name: true,
                        description: true,
                        appearance: true,
                        clothing: true,
                        colors: true,
                        personality: true,
                        isMain: true,
                        gender: true,
                        ageRange: true,
                        profession: true,
                        storyRole: true,
                        background: true,
                        voiceConfig: true,
                        seriesCharacterId: true,
                        createdAt: true,
                        updatedAt: true,
                        referenceImages: referenceImagesQuery(5),
                    },
                },
            },
        };
    }

    return { select };
}

/**
 * Character query with optimized referenceImages
 * @param referenceImagesTake - Number of reference images to include (default: 5)
 */
/**
 * CharacterFormReferenceImage select - excludes imageData (binary data)
 */
export const characterFormReferenceImageSelect = {
    id: true,
    characterFormId: true,
    imageUrl: true,
    thumbnailUrl: true,
    imageType: true,
    isConfirmed: true,
    createdAt: true,
    // Exclude imageData (binary data) - use imageUrl to load from filesystem
} as const;

/**
 * CharacterForm query with select and ordering
 */
export function characterFormQuery() {
    return {
        select: {
            id: true,
            characterId: true,
            name: true,
            description: true,
            appearance: true,
            clothing: true,
            colors: true,
            isDefault: true,
            order: true,
            createdAt: true,
            updatedAt: true,
            referenceImages: {
                select: characterFormReferenceImageSelect,
                orderBy: { createdAt: "desc" as const },
            },
        },
        orderBy: [
            { isDefault: "desc" }, // Default form first
            { order: "asc" },
            { name: "asc" },
        ],
    };
}

export function characterQuery(referenceImagesTake: number = 5) {
    return {
        include: {
            referenceImages: referenceImagesQuery(referenceImagesTake),
            forms: characterFormQuery(),
        },
    } as const;
}
