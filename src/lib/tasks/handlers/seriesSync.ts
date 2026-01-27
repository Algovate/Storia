import prisma from "@/lib/infra/db";
import { AsyncTask, Prisma, Episode, Series, SeriesCharacter, SeriesLocation, SeriesItem, Character, EpisodeItem } from "@prisma/client";
import { emitTaskComplete, emitTaskUpdate } from "@/lib/ws";
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";
import { getSceneLocationSetting } from "@/lib/scene/utils";

// ============================================================================
// Types & Helpers
// ============================================================================

interface ProductionLocks {
    imageGenModel?: string;
    videoModel?: string;
    imageResolution?: string;
    highFidelityMode?: boolean;
    defaultAspectRatio?: string;
}

function parseProductionLocks(raw: string | null | undefined): ProductionLocks | null {
    if (!raw) return null;
    try {
        return JSON.parse(raw) as ProductionLocks;
    } catch {
        return null;
    }
}

const isBlank = (value: string | null | undefined): boolean => {
    return value === null || value === undefined || value.trim() === "";
};

const normalizeKey = (value: string | null | undefined): string => {
    return (value ?? "").trim().toLowerCase();
};

interface SeriesSyncMetadata {
    result?: {
        charactersCreated: number;
        charactersLinked: number;
        createdNames: string[];
        linkedNames: string[];
        baselinesSynced: string[];
        locationsCreated: number;
        locationsLinked: number;
        createdLocationNames: string[];
        linkedLocationNames: string[];
        itemsCreated: number;
        itemsLinked: number;
        createdItemNames: string[];
        linkedItemNames: string[];
    };
}

/**
 * Helper to update task progress in DB and emit socket event
 */
async function updateTaskProgress(
    taskId: string,
    episodeId: string,
    progress: number,
    status: "RUNNING" | "SUCCEEDED" | "FAILED" = "RUNNING",
    metadata?: unknown,
    error?: string
) {
    const data: Prisma.AsyncTaskUpdateInput = {
        progress,
        status,
        metadata: metadata ? JSON.stringify(metadata) : undefined,
        error,
    };

    await prisma.asyncTask.update({
        where: { id: taskId },
        data,
    });

    if (status === "SUCCEEDED") {
        emitTaskComplete({ taskId, episodeId, status, progress, metadata });
    } else if (status === "FAILED") {
        emitTaskComplete({ taskId, episodeId, status, error });
    } else {
        emitTaskUpdate({ taskId, episodeId, status, progress });
    }
}

// ============================================================================
// Sync Logic Functions
// ============================================================================

/**
 * Synchronize baseline settings from Series to Episode
 */
async function syncBaselines(episodeId: string, episode: Episode, series: Series): Promise<string[]> {
    const baselineUpdates: Record<string, unknown> = {};
    const syncedBaselines: string[] = [];

    const fillIfEmpty = (
        episodeField: unknown,
        seriesField: unknown,
        fieldName: string
    ) => {
        if ((episodeField === null || episodeField === undefined || episodeField === "") &&
            seriesField !== null && seriesField !== undefined) {
            baselineUpdates[fieldName] = seriesField;
            syncedBaselines.push(fieldName);
        }
    };

    // Visual baseline
    fillIfEmpty(episode.stylePreset, series.stylePreset, "stylePreset");
    fillIfEmpty(episode.styleDetail, series.styleDetail, "styleDetail");
    fillIfEmpty(episode.globalNegativePrompt, series.globalNegativePrompt, "globalNegativePrompt");
    fillIfEmpty(episode.consistencyProfile, series.consistencyProfile, "consistencyProfile");

    // Audio baseline
    fillIfEmpty(episode.narratorVoiceConfig, series.narratorVoiceConfig, "narratorVoiceConfig");
    fillIfEmpty(episode.ttsModel, series.ttsModel, "ttsModel");
    fillIfEmpty(episode.bgmConfig, series.bgmConfig, "bgmConfig");

    // Production settings (respect locks)
    const locks = parseProductionLocks(series.productionLocks);

    if (locks?.imageGenModel) {
        baselineUpdates.imageGenModel = series.imageGenModel;
        if (episode.imageGenModel !== series.imageGenModel) {
            syncedBaselines.push("imageGenModel (locked)");
        }
    } else {
        fillIfEmpty(episode.imageGenModel, series.imageGenModel, "imageGenModel");
    }

    if (locks?.videoModel) {
        baselineUpdates.videoModel = series.videoModel;
        if (episode.videoModel !== series.videoModel) {
            syncedBaselines.push("videoModel (locked)");
        }
    } else {
        fillIfEmpty(episode.videoModel, series.videoModel, "videoModel");
    }

    if (locks?.imageResolution) {
        baselineUpdates.imageResolution = series.imageResolution;
        if (episode.imageResolution !== series.imageResolution) {
            syncedBaselines.push("imageResolution (locked)");
        }
    } else {
        fillIfEmpty(episode.imageResolution, series.imageResolution, "imageResolution");
    }

    if (locks?.highFidelityMode !== undefined) {
        baselineUpdates.highFidelityMode = series.highFidelityMode;
        if (episode.highFidelityMode !== series.highFidelityMode) {
            syncedBaselines.push("highFidelityMode (locked)");
        }
    } else if (!episode.highFidelityMode && series.highFidelityMode) {
        baselineUpdates.highFidelityMode = series.highFidelityMode;
        syncedBaselines.push("highFidelityMode");
    }

    // Update episode baseline if there are changes
    if (Object.keys(baselineUpdates).length > 0) {
        await prisma.episode.update({
            where: { id: episodeId },
            data: baselineUpdates,
        });
    }

    return syncedBaselines;
}

type CharacterWithImages = Character & { defaultFormId: string | null };

/**
 * Synchronize Characters from Series to Episode
 */
async function syncCharacters(
    episodeId: string,
    seriesCharacters: SeriesCharacter[],
    episodeCharacters: CharacterWithImages[]
): Promise<{ createdNames: string[], linkedNames: string[] }> {
    const episodeMap = new Map(episodeCharacters.map((c) => [c.name, c]));
    const createdNames: string[] = [];
    const linkedNames: string[] = [];

    // Avoid empty transaction
    if (seriesCharacters.length === 0) {
        return { createdNames, linkedNames };
    }

    await prisma.$transaction(async (tx) => {
        for (const sc of seriesCharacters) {
            const existing = episodeMap.get(sc.name);
            if (existing) {
                if (!existing.seriesCharacterId) {
                    await tx.character.update({
                        where: { id: existing.id },
                        data: {
                            seriesCharacterId: sc.id,
                            voiceConfig: existing.voiceConfig ?? sc.voiceConfig ?? undefined,
                            background: existing.background ?? sc.background ?? undefined,
                        },
                    });

                    // Note: We don't auto-create reference images on link if default form exists
                    // Only if we wanted to enforce sync would we look at defaultForm

                    linkedNames.push(sc.name);
                }
                continue;
            }

            await tx.character.create({
                data: {
                    episodeId: episodeId,
                    name: sc.name,
                    description: sc.description,
                    appearance: sc.appearance,
                    clothing: sc.clothing,
                    colors: sc.colors,
                    personality: sc.personality,
                    gender: sc.gender,
                    ageRange: sc.ageRange,
                    profession: sc.profession,
                    storyRole: sc.storyRole,
                    background: sc.background,
                    voiceConfig: sc.voiceConfig,
                    isMain: episodeCharacters.length === 0 && createdNames.length === 0,
                    seriesCharacterId: sc.id,
                    forms: sc.imageUrl ? {
                        create: {
                            name: "默认形态",
                            description: "初始形态",
                            appearance: sc.appearance,
                            clothing: sc.clothing,
                            colors: sc.colors,
                            order: 0,
                            faceSheetImageUrl: sc.imageUrl,
                        } as any
                    } : undefined
                },
            });

            // Note: We need a second pass or check to link defaultFormId if we just created forms?
            // Actually, in the create call above we created nested forms.
            // We can't easily link defaultFormId in the same create call because of circular dependency in some SQL implementations,
            // but Prisma might handle it if we use `connect`. 
            // However, simpler to let the created form stay there. 
            // For now, we omit setting defaultFormId immediately, or we do it in a callback.
            // But wait, if we don't set defaultFormId, then `defaultForm` relation is null.
            // We should ideally set it.
            // Given the complexity of transaction, let's just create the character, then update it.

            // Re-thinking: Use a cleaner approach.
            // Create character with forms.
            // Then find the form ID?
            // Or just create character, then create form, then update character.

            // See below for simplified logic if we split the operation inside transaction.
            const newChar = await tx.character.findFirst({ where: { episodeId, name: sc.name }, include: { forms: true } });
            if (newChar && newChar.forms.length > 0) {
                await tx.character.update({
                    where: { id: newChar.id },
                    data: { defaultFormId: newChar.forms[0].id } as any
                });
            }

            createdNames.push(sc.name);
        }
    }, {
        maxWait: 5000,
        timeout: 30000 // 30s timeout
    });

    return { createdNames, linkedNames };
}

// Re-write syncCharacters completely to handle the logic properly
async function syncCharactersRefactored(
    episodeId: string,
    seriesCharacters: SeriesCharacter[],
    episodeCharacters: CharacterWithImages[]
): Promise<{ createdNames: string[], linkedNames: string[] }> {
    const episodeMap = new Map(episodeCharacters.map((c) => [c.name, c]));
    const createdNames: string[] = [];
    const linkedNames: string[] = [];

    if (seriesCharacters.length === 0) return { createdNames, linkedNames };

    for (const sc of seriesCharacters) {
        const existing = episodeMap.get(sc.name);
        if (existing) {
            if (!existing.seriesCharacterId) {
                await prisma.character.update({
                    where: { id: existing.id },
                    data: { seriesCharacterId: sc.id }
                });
                linkedNames.push(sc.name);
            }
        } else {
            // Create new character
            const created = await prisma.character.create({
                data: {
                    episodeId: episodeId,
                    name: sc.name,
                    description: sc.description,
                    appearance: sc.appearance,
                    clothing: sc.clothing,
                    colors: sc.colors,
                    personality: sc.personality,
                    gender: sc.gender,
                    ageRange: sc.ageRange,
                    profession: sc.profession,
                    storyRole: sc.storyRole,
                    background: sc.background,
                    voiceConfig: sc.voiceConfig,
                    isMain: episodeCharacters.length === 0 && createdNames.length === 0,
                    seriesCharacterId: sc.id,
                }
            });

            // Create Default Form if image exists
            if (sc.imageUrl) {
                const form = await prisma.characterForm.create({
                    data: {
                        characterId: created.id,
                        name: "默认形态",
                        description: "From Series Sync",
                        appearance: sc.appearance,
                        clothing: sc.clothing,
                        colors: sc.colors,
                        order: 0,
                        faceSheetImageUrl: sc.imageUrl,
                    } as any
                });

                await prisma.character.update({
                    where: { id: created.id },
                    data: { defaultFormId: form.id } as any
                });
            }
            createdNames.push(sc.name);
        }
    }
    return { createdNames, linkedNames };
}

/**
 * Synchronize Locations/Scenes from Series to Episode
 */
async function syncLocations(
    episodeId: string,
    seriesLocations: SeriesLocation[]
): Promise<{ createdLocationNames: string[], linkedLocationNames: string[] }> {
    const createdLocationNames: string[] = [];
    const linkedLocationNames: string[] = [];

    if (seriesLocations.length === 0) {
        return { createdLocationNames, linkedLocationNames };
    }

    await prisma.$transaction(async (tx) => {
        let story = await tx.story.findUnique({
            where: { episodeId },
            include: { scenes: { include: { referenceImage: true, episodeLocation: true } } },
        });

        if (!story) {
            story = await tx.story.create({
                data: { episodeId, rawText: "" },
                include: { scenes: { include: { referenceImage: true, episodeLocation: true } } },
            });
        }

        const scenes = story.scenes || [];

        // Scenario 1: No scenes enable - bulk create
        if (scenes.length === 0) {
            for (const [index, loc] of seriesLocations.entries()) {
                // First, create or find EpisodeLocation
                let episodeLocation = await tx.episodeLocation.findFirst({
                    where: {
                        episodeId,
                        seriesLocationId: loc.id,
                    },
                    include: {
                        // defaultForm: true, // Removed, EpisodeLocation doesn't have defaultForm
                        // seriesCharacter: true // Removed, EpisodeLocation doesn't have seriesCharacter
                        seriesLocation: true
                    },
                }) as any;

                if (!episodeLocation) {
                    episodeLocation = await tx.episodeLocation.create({
                        data: {
                            episodeId,
                            name: loc.name,
                            description: loc.description,
                            setting: loc.setting,
                            mood: loc.mood,
                            imageUrl: loc.imageUrl,
                            thumbnailUrl: loc.thumbnailUrl,
                            imageData: loc.imageData,
                            isConfirmed: loc.isConfirmed,
                            seriesLocationId: loc.id,
                        },
                    }) as any;
                }

                if (!episodeLocation) {
                    // Should not happen if create succeeds, but for type safety
                    throw new Error("Failed to create or find episodeLocation");
                }

                // Then create Scene linked to EpisodeLocation
                await tx.scene.create({
                    data: {
                        storyId: story.id,
                        order: index,
                        name: loc.name,
                        description: loc.description ?? "",
                        mood: loc.mood,
                        // setting removed - location information is now in EpisodeLocation (already set above)
                        episodeLocationId: episodeLocation.id,
                        lastSyncedAt: new Date(),
                        lastSyncDirection: "from-series",
                        referenceImage: loc.imageUrl
                            ? {
                                create: {
                                    imageUrl: loc.imageUrl,
                                    thumbnailUrl: loc.thumbnailUrl || undefined,
                                    imageData: loc.imageData || undefined,
                                    isConfirmed: loc.isConfirmed,
                                },
                            }
                            : undefined,
                    },
                });
                createdLocationNames.push(loc.name);
            }
            return;
        }

        // Scenario 2: Scenes exist - try to match and link
        const sceneBySeriesId = new Map<string, typeof scenes[number]>();
        const sceneByName = new Map<string, typeof scenes[number]>();
        const sceneBySetting = new Map<string, typeof scenes[number]>();
        for (const scene of scenes) {
            // Match by episodeLocation.seriesLocationId
            if (scene.episodeLocation?.seriesLocationId) {
                sceneBySeriesId.set(scene.episodeLocation.seriesLocationId, scene);
            }
            if (scene.name) {
                sceneByName.set(normalizeKey(scene.name), scene);
            }
            // Use episodeLocation.setting instead of scene.setting
            const locationSetting = getSceneLocationSetting(scene);
            if (locationSetting) {
                sceneBySetting.set(normalizeKey(locationSetting), scene);
            }
        }

        const claimedSceneIds = new Set<string>();

        for (const loc of seriesLocations) {
            let matchedByName = false;
            let scene = sceneBySeriesId.get(loc.id);
            if (!scene) {
                const nameKey = normalizeKey(loc.name);
                scene = sceneByName.get(nameKey) || sceneBySetting.get(nameKey);
                matchedByName = !!scene;
            }

            if (!scene || claimedSceneIds.has(scene.id)) {
                continue;
            }

            claimedSceneIds.add(scene.id);

            // Check if scene needs an EpisodeLocation or if existing one needs to be updated
            let episodeLocation = scene.episodeLocation;

            if (!episodeLocation) {
                // Create new EpisodeLocation for this scene
                episodeLocation = await tx.episodeLocation.create({
                    data: {
                        episodeId,
                        name: loc.name,
                        description: loc.description,
                        setting: loc.setting, // setting comes from SeriesLocation, not Scene
                        mood: scene.mood || loc.mood,
                        imageUrl: loc.imageUrl,
                        thumbnailUrl: loc.thumbnailUrl,
                        imageData: loc.imageData,
                        isConfirmed: loc.isConfirmed,
                        seriesLocationId: loc.id,
                    },
                });
            } else if (!episodeLocation.seriesLocationId) {
                // Update existing EpisodeLocation to link to SeriesLocation
                episodeLocation = await tx.episodeLocation.update({
                    where: { id: episodeLocation.id },
                    data: {
                        seriesLocationId: loc.id,
                        // Update other fields if EpisodeLocation is missing them
                        name: episodeLocation.name || loc.name,
                        description: episodeLocation.description || loc.description,
                        setting: episodeLocation.setting || loc.setting,
                        mood: episodeLocation.mood || loc.mood,
                        imageUrl: episodeLocation.imageUrl || loc.imageUrl,
                        thumbnailUrl: episodeLocation.thumbnailUrl || loc.thumbnailUrl,
                        imageData: episodeLocation.imageData || loc.imageData,
                    },
                });
            }

            const updateData: Prisma.SceneUpdateInput = {};

            // Link scene to EpisodeLocation if not already linked
            if (scene.episodeLocationId !== episodeLocation.id) {
                updateData.episodeLocation = { connect: { id: episodeLocation.id } };
            }

            if (isBlank(scene.name) && loc.name) {
                updateData.name = loc.name;
            }
            if (isBlank(scene.description) && loc.description) {
                updateData.description = loc.description;
            }
            // setting removed from Scene - location information is now in EpisodeLocation
            if (isBlank(scene.mood) && loc.mood) {
                updateData.mood = loc.mood;
            }
            if (!scene.referenceImage && loc.imageUrl) {
                updateData.referenceImage = {
                    create: {
                        imageUrl: loc.imageUrl,
                        thumbnailUrl: loc.thumbnailUrl || undefined,
                        imageData: loc.imageData || undefined,
                        isConfirmed: loc.isConfirmed,
                    },
                } as any;
            }

            if (Object.keys(updateData).length > 0) {
                updateData.lastSyncedAt = new Date();
                updateData.lastSyncDirection = "from-series";
                await tx.scene.update({
                    where: { id: scene.id },
                    data: updateData,
                });
                if (!scene.episodeLocation?.seriesLocationId || matchedByName) {
                    linkedLocationNames.push(loc.name);
                }
            }
        }
    }, {
        maxWait: 5000,
        timeout: 30000 // 30s timeout
    });

    return { createdLocationNames, linkedLocationNames };
}

/**
 * Synchronize Items from Series to Episode
 */
async function syncItems(
    episodeId: string,
    seriesItems: SeriesItem[],
    episodeItems: EpisodeItem[]
): Promise<{ createdItemNames: string[], linkedItemNames: string[] }> {
    const episodeMap = new Map(episodeItems.map((item) => [item.name, item]));
    const createdItemNames: string[] = [];
    const linkedItemNames: string[] = [];

    // Avoid empty transaction
    if (seriesItems.length === 0) {
        return { createdItemNames, linkedItemNames };
    }

    await prisma.$transaction(async (tx) => {
        for (const si of seriesItems) {
            const existing = episodeMap.get(si.name);
            if (existing) {
                if (!existing.seriesItemId) {
                    await tx.episodeItem.update({
                        where: { id: existing.id },
                        data: {
                            seriesItemId: si.id,
                            description: existing.description ?? si.description ?? undefined,
                            category: existing.category ?? si.category ?? undefined,
                        },
                    });

                    // Copy series item's image if episode item has none
                    if (si.imageUrl && !existing.imageUrl) {
                        await tx.episodeItem.update({
                            where: { id: existing.id },
                            data: {
                                imageUrl: si.imageUrl,
                                thumbnailUrl: si.thumbnailUrl || undefined,
                                imageData: si.imageData || undefined,
                                isConfirmed: si.isConfirmed,
                            },
                        });
                    }

                    linkedItemNames.push(si.name);
                }
                continue;
            }

            await tx.episodeItem.create({
                data: {
                    episodeId,
                    seriesItemId: si.id,
                    name: si.name,
                    description: si.description,
                    category: si.category,
                    imageUrl: si.imageUrl,
                    thumbnailUrl: si.thumbnailUrl,
                    imageData: si.imageData,
                    isConfirmed: si.isConfirmed,
                },
            });

            createdItemNames.push(si.name);
        }
    }, {
        maxWait: 5000,
        timeout: 30000 // 30s timeout
    });

    return { createdItemNames, linkedItemNames };
}

// ============================================================================
// Main Task Handler
// ============================================================================

/**
 * Handle Series Sync Task
 * Synchronizes series-level characters, locations, and baseline settings into a episode
 */
export async function handleSeriesSyncTask(task: AsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    try {
        await updateTaskProgress(task.id, task.episodeId, 10, "RUNNING");

        // 1. Fetch Context
        const episode = await prisma.episode.findUnique({
            where: { id: task.episodeId },
        });

        if (!episode) throw new Error("Episode not found");
        if (!episode.seriesId) throw new Error("Episode is not linked to a series");

        await updateTaskProgress(task.id, task.episodeId, 20);

        const [series, seriesCharacters, episodeCharacters, seriesLocations, seriesItems, episodeItems] = await Promise.all([
            prisma.series.findUnique({ where: { id: episode.seriesId } }),
            prisma.seriesCharacter.findMany({ where: { seriesId: episode.seriesId } }),
            (prisma.character.findMany({
                where: { episodeId: task.episodeId },
                include: {
                    defaultForm: true
                } as any
            }) as Promise<any[]>),
            prisma.seriesLocation.findMany({ where: { seriesId: episode.seriesId } }),
            prisma.seriesItem.findMany({ where: { seriesId: episode.seriesId } }),
            prisma.episodeItem.findMany({ where: { episodeId: task.episodeId } })
        ]) as unknown as [Series | null, SeriesCharacter[], any[], SeriesLocation[], SeriesItem[], EpisodeItem[]];

        if (!series) throw new Error("Series not found");

        await updateTaskProgress(task.id, task.episodeId, 30);

        // 2. Sync Baselines
        const syncedBaselines = await syncBaselines(task.episodeId, episode, series);
        await updateTaskProgress(task.id, task.episodeId, 45);

        // 2.5. Sync Series Style (respecting style locks)
        const { BaselineService } = await import("@/lib/episode/services/baselineService");
        const { parseStyleLocks } = await import("@/lib/style/styleLocks");
        const styleLocks = parseStyleLocks(series.styleLocks);
        const forceSync = styleLocks?.forceSyncToEpisodes ?? false;
        const syncedStyleFields = await BaselineService.syncSeriesStyle(task.episodeId, forceSync);
        if (syncedStyleFields.length > 0) {
            syncedBaselines.push(...syncedStyleFields.map(f => `style:${f}`));
        }
        await updateTaskProgress(task.id, task.episodeId, 50);

        // 3. Sync Characters
        const charResult = await syncCharacters(task.episodeId, seriesCharacters, episodeCharacters);
        await updateTaskProgress(task.id, task.episodeId, 70);

        // 4. Sync Locations
        const locResult = await syncLocations(task.episodeId, seriesLocations);
        await updateTaskProgress(task.id, task.episodeId, 80);

        // 5. Sync Items
        const itemResult = await syncItems(task.episodeId, seriesItems, episodeItems);
        await updateTaskProgress(task.id, task.episodeId, 90);

        // 6. Complete
        const result: SeriesSyncMetadata = {
            result: {
                charactersCreated: charResult.createdNames.length,
                charactersLinked: charResult.linkedNames.length,
                createdNames: charResult.createdNames,
                linkedNames: charResult.linkedNames,
                baselinesSynced: syncedBaselines,
                locationsCreated: locResult.createdLocationNames.length,
                locationsLinked: locResult.linkedLocationNames.length,
                createdLocationNames: locResult.createdLocationNames,
                linkedLocationNames: locResult.linkedLocationNames,
                itemsCreated: itemResult.createdItemNames.length,
                itemsLinked: itemResult.linkedItemNames.length,
                createdItemNames: itemResult.createdItemNames,
                linkedItemNames: itemResult.linkedItemNames,
            }
        };

        console.log(
            `[SeriesSync] Completed for episode ${task.episodeId}: ` +
            `${charResult.createdNames.length} chars created, ${locResult.createdLocationNames.length} locs created, ${itemResult.createdItemNames.length} items created.`
        );

        await updateTaskProgress(task.id, task.episodeId, 100, "SUCCEEDED", result);

        return { taskId: task.id, status: "SUCCEEDED", updated: true };

    } catch (error) {
        console.error(`[SeriesSync] Failed for task ${task.id}:`, error);
        const errorMessage = error instanceof Error ? error.message : String(error);
        await updateTaskProgress(task.id, task.episodeId, 0, "FAILED", undefined, errorMessage);
        return { taskId: task.id, status: "FAILED", updated: true, error: errorMessage };
    }
}
