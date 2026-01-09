import prisma from "@/lib/db";
import { AsyncTask, Prisma } from "@prisma/client";
import { emitTaskComplete, emitTaskUpdate } from "@/lib/socket";
import { claimAsyncTask } from "@/lib/taskHandlers/taskClaim";

interface ProductionLocks {
    imageGenModel?: string;
    videoModel?: string;
    imageResolution?: string;
    highFidelityMode?: boolean;
    thresholds?: {
        similarity?: number;
        color?: number;
        continuity?: number;
    };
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
    };
}

/**
 * Handle Series Sync Task
 * Synchronizes series-level characters, locations, and baseline settings into a episode
 */
export async function handleSeriesSyncTask(task: AsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    try {
        // Mark as running
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: "RUNNING", progress: 10 }
        });

        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "RUNNING",
            progress: 10
        });

        // Fetch episode
        const episode = await prisma.episode.findUnique({
            where: { id: task.episodeId },
        });

        if (!episode) {
            throw new Error("Episode not found");
        }
        if (!episode.seriesId) {
            throw new Error("Episode is not linked to a series");
        }

        // Update progress
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { progress: 20 }
        });
        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "RUNNING",
            progress: 20
        });

        // Fetch series and series characters
        const [series, seriesCharacters, episodeCharacters] = await Promise.all([
            prisma.series.findUnique({ where: { id: episode.seriesId } }),
            prisma.seriesCharacter.findMany({ where: { seriesId: episode.seriesId } }),
            prisma.character.findMany({
                where: { episodeId: task.episodeId },
                include: { referenceImages: true },
            }),
        ]);

        if (!series) {
            throw new Error("Series not found");
        }

        // Update progress
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { progress: 30 }
        });
        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "RUNNING",
            progress: 30
        });

        // ===== SYNC BASELINE SETTINGS =====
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
                where: { id: task.episodeId },
                data: baselineUpdates,
            });
        }

        // Update progress
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { progress: 50 }
        });
        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "RUNNING",
            progress: 50
        });

        // ===== SYNC CHARACTERS =====
        const episodeMap = new Map(episodeCharacters.map((c) => [c.name, c]));
        const createdNames: string[] = [];
        const linkedNames: string[] = [];

        const totalCharacters = seriesCharacters.length;
        let processedCharacters = 0;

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

                        // Copy series character's reference image if episode character has none
                        if (sc.imageUrl && existing.referenceImages.length === 0) {
                            await tx.referenceImage.create({
                                data: {
                                    characterId: existing.id,
                                    imageUrl: sc.imageUrl,
                                    thumbnailUrl: sc.thumbnailUrl || undefined,
                                    imageData: sc.imageData || undefined,
                                    isConfirmed: sc.isConfirmed,
                                    imageType: "sheet",
                                },
                            });
                        }

                        linkedNames.push(sc.name);
                    }
                    processedCharacters++;
                    continue;
                }

                await tx.character.create({
                    data: {
                        episodeId: task.episodeId,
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
                        referenceImages: sc.imageUrl
                            ? {
                                create: {
                                    imageUrl: sc.imageUrl,
                                    thumbnailUrl: sc.thumbnailUrl || undefined,
                                    imageData: sc.imageData || undefined,
                                    isConfirmed: sc.isConfirmed,
                                    imageType: "sheet" // Default to sheet or portrait? Given it's a series template, maybe sheet or let default (sheet) handle it.
                                },
                            }
                            : undefined,
                    },
                });
                createdNames.push(sc.name);
                processedCharacters++;

                // Update progress incrementally
                const currentProgress = 50 + Math.floor((processedCharacters / totalCharacters) * 40);
                await prisma.asyncTask.update({
                    where: { id: task.id },
                    data: { progress: currentProgress }
                });
                emitTaskUpdate({
                    taskId: task.id,
                    episodeId: task.episodeId,
                    status: "RUNNING",
                    progress: currentProgress
                });
            }
        });

        // ===== SYNC LOCATIONS =====
        const seriesLocations = await prisma.seriesLocation.findMany({ where: { seriesId: episode.seriesId } });
        const createdLocationNames: string[] = [];
        const linkedLocationNames: string[] = [];
        let locationsCreated = 0;
        let locationsLinked = 0;

        if (seriesLocations.length > 0) {
            await prisma.$transaction(async (tx) => {
                let story = await tx.story.findUnique({
                    where: { episodeId: task.episodeId },
                    include: { scenes: { include: { referenceImage: true } } },
                });

                if (!story) {
                    story = await tx.story.create({
                        data: { episodeId: task.episodeId, rawText: "" },
                        include: { scenes: { include: { referenceImage: true } } },
                    });
                }

                const scenes = story.scenes || [];

                if (scenes.length === 0) {
                    for (const [index, loc] of seriesLocations.entries()) {
                        await tx.scene.create({
                            data: {
                                storyId: story.id,
                                order: index,
                                name: loc.name,
                                description: loc.description ?? "",
                                mood: loc.mood,
                                setting: loc.setting,
                                seriesLocationId: loc.id,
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
                    locationsCreated = createdLocationNames.length;
                    return;
                }

                const sceneBySeriesId = new Map<string, typeof scenes[number]>();
                const sceneByName = new Map<string, typeof scenes[number]>();
                const sceneBySetting = new Map<string, typeof scenes[number]>();
                for (const scene of scenes) {
                    if (scene.seriesLocationId) {
                        sceneBySeriesId.set(scene.seriesLocationId, scene);
                    }
                    if (scene.name) {
                        sceneByName.set(normalizeKey(scene.name), scene);
                    }
                    if (scene.setting) {
                        sceneBySetting.set(normalizeKey(scene.setting), scene);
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

                    const updateData: Prisma.SceneUpdateInput = {};

                    if (!scene.seriesLocationId) {
                        updateData.seriesLocation = { connect: { id: loc.id } };
                    }
                    if (isBlank(scene.name) && loc.name) {
                        updateData.name = loc.name;
                    }
                    if (isBlank(scene.description) && loc.description) {
                        updateData.description = loc.description;
                    }
                    if (isBlank(scene.setting) && loc.setting) {
                        updateData.setting = loc.setting;
                    }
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
                        };
                    }

                    if (Object.keys(updateData).length > 0) {
                        updateData.lastSyncedAt = new Date();
                        updateData.lastSyncDirection = "from-series";
                        await tx.scene.update({
                            where: { id: scene.id },
                            data: updateData,
                        });
                        if (!scene.seriesLocationId || matchedByName) {
                            linkedLocationNames.push(loc.name);
                        }
                    }
                }

                locationsLinked = linkedLocationNames.length;
            });
        }

        const result: SeriesSyncMetadata = {
            result: {
                charactersCreated: createdNames.length,
                charactersLinked: linkedNames.length,
                createdNames,
                linkedNames,
                baselinesSynced: syncedBaselines,
                locationsCreated,
                locationsLinked,
                createdLocationNames,
                linkedLocationNames,
            }
        };

        // Mark as succeeded
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "SUCCEEDED",
                progress: 100,
                metadata: JSON.stringify(result),
            }
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "SUCCEEDED",
            progress: 100,
            metadata: result
        });

        console.log(
            `[SeriesSync] Completed for episode ${task.episodeId}: ` +
            `${createdNames.length} characters created, ${linkedNames.length} characters linked, ` +
            `${locationsCreated} locations created, ${locationsLinked} locations linked, ` +
            `${syncedBaselines.length} baselines synced`
        );

        return { taskId: task.id, status: "SUCCEEDED", updated: true };

    } catch (error) {
        console.error(`[SeriesSync] Failed for task ${task.id}:`, error);
        const errorMessage = error instanceof Error ? error.message : String(error);

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "FAILED",
                error: errorMessage,
            }
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "FAILED",
            error: errorMessage
        });

        return { taskId: task.id, status: "FAILED", updated: true, error: errorMessage };
    }
}
