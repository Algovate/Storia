import prisma from "@/lib/infra/db";
import { Prisma, Character, EpisodeItem, SeriesCharacter, SeriesLocation, SeriesItem } from "@prisma/client";
import { transformCharacters } from "@/lib/characters/utils";

import { v4 as uuidv4 } from 'uuid';
import type { ParsedStoryData, ParsedCharacter, ParsedScene } from "@/lib/types/story";
import { SeriesService } from "@/lib/episode/services/seriesService";
import type { AudioDirectorPlan, SpeechTrack } from "@/types/episode";
import type { ScriptResult } from "@/types/script";
import { logger } from "@/lib/infra/logger";
import { mergeProgress, createProgressCollector } from "./utils/progressTracker";
import { planSpeechTimeline } from "@/lib/audio/speechTimeline";
import { cleanupCreatedResources, type CreatedResources } from "./utils/resourceCleanup";
import { createCharacters } from "./resourceCreators/characterCreator";
import { createItems } from "./resourceCreators/itemCreator";
import { createScenes } from "./resourceCreators/sceneCreator";
import { getSceneLocationSetting } from "@/lib/scene/utils";
import { createPanels, type CreatedPanel } from "./resourceCreators/panelCreator";
import { createShots, type ShotCreationData } from "./resourceCreators/shotCreator";
import { deserializeList } from "./utils/serialization";
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";

/**
 * Save progress callback type
 */
export interface SaveProgress {
    charactersCreated?: Array<{ name: string; isNew: boolean }>;
    charactersMatched?: Array<{ name: string; seriesName: string; method: string }>;
    charactersUpdated?: Array<{ name: string }>;
    itemsCreated?: Array<{ name: string; type?: string }>;
    itemsMatched?: Array<{ name: string; seriesName: string; method: string }>;
    scenesCreated?: Array<{ name: string; panelCount?: number }>;
    scenesMatched?: Array<{ name: string; seriesName: string; method: string }>;
    locationsMatched?: Array<{ name: string; seriesName: string; method: string }>;
}

/**
 * Transaction timeout configurations
 */
const TRANSACTION_TIMEOUTS = {
    QUICK: { timeout: 10000, maxWait: 5000 },      // 10s - quick operations
    MEDIUM: { timeout: 60000, maxWait: 10000 },    // 60s - moderate operations
    SCENES: { timeout: 120000, maxWait: 10000 },   // 120s - scene creation
    PANELS: { timeout: 180000, maxWait: 10000 },   // 180s - panel batch creation
} as const;

export class StoryService {

    /**
     * Save parsed story data to the database.
     * 
     * @param clearExisting - Whether to clear existing characters before saving.
     *   Default: true (clears all existing characters, scenes, items, locations).
     *   Set to false to preserve existing characters for updates.
     */
    static async saveParsedStory(
        episodeId: string,
        rawText: string,
        parsedData: ParsedStoryData,
        narrationPreference: "auto" | "low" | "none" = "auto",
        script?: ScriptResult,
        editingBuffer = 1.0,
        onProgress?: (progress: SaveProgress) => void | Promise<void>,
        clearExisting: boolean = true
    ) {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: { seriesId: true, targetDuration: true, styleDetail: true, stylePreset: true },
        });

        const seriesCharacterMap = await SeriesService.getSeriesCharacterMap(episode?.seriesId);
        const seriesLocationMap = await SeriesService.getSeriesLocationMap(episode?.seriesId);
        const seriesItemMap = await SeriesService.getSeriesItemMap(episode?.seriesId);
        const existingCharacters = await prisma.character.findMany({
            where: { episodeId },
        });

        // Collect progress information
        const saveProgress: SaveProgress = {};

        // Progress callback wrapper
        const progressCallback = async (progress: SaveProgress) => {
            mergeProgress(saveProgress, progress);
            if (onProgress) {
                await onProgress(saveProgress);
            }
        };

        // Track created resources for cleanup in case of failure
        const createdResources: CreatedResources = {
            characterIds: [],
            itemIds: [],
            sceneIds: []
        };

        try {
            // 1. Clear existing data
            await this._clearExistingData(episodeId, clearExisting);

            // 2. Create story
            const story = await this._createStoryRecord(episodeId, rawText, script);
            createdResources.storyId = story.id;

            // 3. Create characters and items
            const { savedCharacters, createdEpisodeItems } = await this._createCharactersAndItems(
                episodeId,
                parsedData,
                seriesCharacterMap,
                seriesItemMap,
                existingCharacters,
                clearExisting,
                progressCallback
            );
            createdResources.characterIds = savedCharacters.map(c => c.id);
            createdResources.itemIds = createdEpisodeItems.map(i => i.id);

            // 4. Create scenes and panels
            const { createdScenes, createdPanels, sceneCount, panelCount } = await this._createScenesAndPanels(
                story.id,
                episodeId,
                parsedData,
                createdEpisodeItems,
                seriesLocationMap,
                narrationPreference,
                progressCallback
            );
            createdResources.sceneIds = createdScenes.map(s => s.id);

            // 5. Generate Audio Plan (Speech Tracks)
            const speechTracks = this._generateSpeechTracks(
                createdPanels,
                createdScenes,
                parsedData,
                savedCharacters,
                episode?.styleDetail,
                episode?.stylePreset
            );

            // 6. Save Audio Plan and Update Episode Status
            await this._saveAudioPlan(
                episodeId,
                speechTracks,
                editingBuffer,
                episode?.targetDuration || EPISODE_DEFAULTS.targetDuration,
                clearExisting
            );

            // 7. Fetch and return complete data
            return await this._fetchCompleteStoryData(
                story.id,
                episodeId,
                episode?.seriesId,
                savedCharacters,
                createdEpisodeItems,
                sceneCount,
                panelCount
            );

        } catch (error) {
            // Log error with context about what was created
            logger.error(`[StoryService] Failed to save parsed story (episodeId: ${episodeId}):`, error as Error);
            logger.error(`[StoryService] Created resources before failure:`, {
                storyId: createdResources.storyId,
                characterCount: createdResources.characterIds.length,
                itemCount: createdResources.itemIds.length,
                sceneCount: createdResources.sceneIds.length,
            });

            // Attempt to clean up partially created resources
            if (createdResources.storyId || createdResources.characterIds.length > 0 ||
                createdResources.itemIds.length > 0 || createdResources.sceneIds.length > 0) {
                logger.info(`[StoryService] Attempting to clean up partially created resources...`);
                await cleanupCreatedResources(episodeId, createdResources);
            }

            throw error;
        }
    }

    /**
     * Supplemental character extraction from story text.
     * This method extracts characters from the story and upserts them without affecting panels or scenes.
     */
    static async supplementCharacters(
        episodeId: string,
        onProgress?: (progress: SaveProgress) => void | Promise<void>,
        characterHints?: string[]
    ) {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: { story: true },
        });

        if (!episode || !episode.story) {
            throw new Error("Episode or story not found");
        }

        const seriesId = episode.seriesId;
        const rawText = episode.story.rawText;

        // 1. Analyze characters using AI
        const { analyzeCharacters: analyzeChars } = await import("@/lib/ai/story/resourceExtraction");
        const seriesCharacterMap = await SeriesService.getSeriesCharacterMap(seriesId);

        // Prepare series context for AI analysis
        const seriesCharacters = await prisma.seriesCharacter.findMany({
            where: { seriesId: seriesId || "" }
        });

        const seriesContext = seriesId ? {
            characters: seriesCharacters.map(c => ({
                name: c.name,
                description: c.description,
                appearance: c.appearance || "",
            })),
            // Locations and items are less critical for character analysis but good for context
            locations: [],
            items: []
        } : undefined;

        const extractedCharacters = await analyzeChars(rawText, { seriesContext, characterHints });

        // 2. Fetch existing characters to avoid duplicates and handle updates
        const existingCharacters = await prisma.character.findMany({
            where: { episodeId },
        });

        // 3. Upsert characters in a transaction
        const characterProgress: SaveProgress = {};
        const savedCharacters = await prisma.$transaction(async (tx) => {
            return await createCharacters(
                tx,
                episodeId,
                extractedCharacters,
                seriesCharacterMap,
                existingCharacters,
                createProgressCollector(characterProgress)
            );
        }, TRANSACTION_TIMEOUTS.MEDIUM);

        // 4. Report progress
        if (onProgress && Object.keys(characterProgress).length > 0) {
            await onProgress(characterProgress);
        }

        return {
            characters: transformCharacters(savedCharacters),
            count: savedCharacters.length,
        };
    }

    // --- Private Helper Methods ---

    private static async _clearExistingData(episodeId: string, clearExisting: boolean) {
        await prisma.$transaction(async (tx) => {
            await tx.story.deleteMany({ where: { episodeId } });
            await tx.panel.deleteMany({ where: { episodeId } });
            await tx.episodeLocation.deleteMany({ where: { episodeId } });
            await tx.episodeItem.deleteMany({ where: { episodeId } });

            if (clearExisting) {
                await tx.character.deleteMany({ where: { episodeId } });
            }
        }, TRANSACTION_TIMEOUTS.QUICK);
    }

    private static async _createStoryRecord(episodeId: string, rawText: string, script?: ScriptResult) {
        return await prisma.$transaction(async (tx) => {
            const storyData: Parameters<typeof tx.story.create>[0]["data"] = {
                episodeId,
                rawText,
                storySummary: script?.storySummary || null,
            };
            return await tx.story.create({ data: storyData });
        }, TRANSACTION_TIMEOUTS.QUICK);
    }

    private static async _createCharactersAndItems(
        episodeId: string,
        parsedData: ParsedStoryData,
        seriesCharacterMap: Map<string, SeriesCharacter>,
        seriesItemMap: Map<string, SeriesItem>,
        existingCharacters: Character[],
        clearExisting: boolean,
        progressCallback: (progress: SaveProgress) => Promise<void>
    ) {
        const characterProgress: SaveProgress = {};
        const itemProgress: SaveProgress = {};

        const { savedChars, createdItems } = await prisma.$transaction(async (tx) => {
            // Create characters
            const chars = await createCharacters(
                tx,
                episodeId,
                parsedData.characters || [],
                seriesCharacterMap,
                clearExisting ? [] : existingCharacters,
                createProgressCollector(characterProgress)
            );

            // Create items
            const items = parsedData.items
                ? await createItems(
                    tx,
                    episodeId,
                    parsedData.items,
                    seriesItemMap,
                    createProgressCollector(itemProgress)
                )
                : [];

            return { savedChars: chars, createdItems: items };
        }, TRANSACTION_TIMEOUTS.MEDIUM);

        if (Object.keys(characterProgress).length > 0) await progressCallback(characterProgress);
        if (Object.keys(itemProgress).length > 0) await progressCallback(itemProgress);

        return { savedCharacters: savedChars, createdEpisodeItems: createdItems };
    }

    private static async _createScenesAndPanels(
        storyId: string,
        episodeId: string,
        parsedData: ParsedStoryData,
        createdEpisodeItems: EpisodeItem[],
        seriesLocationMap: Map<string, SeriesLocation>,
        narrationPreference: "auto" | "low" | "none",
        progressCallback: (progress: SaveProgress) => Promise<void>
    ) {
        const sceneProgress: SaveProgress = {};

        // Create Scenes
        const { createdScenes, panelsData } = await prisma.$transaction(async (tx) => {
            return await createScenes(
                tx,
                storyId,
                episodeId,
                parsedData.scenes || [],
                seriesLocationMap,
                createdEpisodeItems,
                createProgressCollector(sceneProgress)
            );
        }, TRANSACTION_TIMEOUTS.SCENES);

        if (Object.keys(sceneProgress).length > 0) await progressCallback(sceneProgress);

        // Create Panels
        const { count: createdPanelCount, panels: createdPanels } = await prisma.$transaction(async (tx) => {
            return await createPanels(
                tx,
                episodeId,
                panelsData,
                narrationPreference
            );
        }, TRANSACTION_TIMEOUTS.PANELS);

        // Create Shots — 1:1 default Layout Engine mode
        // Match panels to panelsData by order (both arrays are sorted by order)
        let shotCount = 0;
        try {
            const shotsData: ShotCreationData[] = panelsData
                .map((pd, idx) => {
                    const panel = createdPanels[idx];
                    if (!panel) return null;
                    return {
                        sceneId: pd.sceneId,
                        panelId: panel.id,
                        order: idx,
                        panelData: pd.panelData,
                    } satisfies ShotCreationData;
                })
                .filter((s): s is ShotCreationData => s !== null);

            if (shotsData.length > 0) {
                shotCount = await prisma.$transaction(async (tx) => {
                    return await createShots(tx, shotsData);
                }, TRANSACTION_TIMEOUTS.PANELS);
                logger.info(`[StoryService] Created ${shotCount} Shot records (1:1 with Panels)`);
            }
        } catch (shotError) {
            // Shot creation is non-fatal — log and continue so existing functionality is unaffected
            logger.warn("[StoryService] Shot creation failed (non-fatal):", shotError as Error);
        }

        return {
            createdScenes,
            createdPanels,
            sceneCount: createdScenes.length,
            panelCount: createdPanelCount
        };
    }

    private static _generateSpeechTracks(
        createdPanels: CreatedPanel[],
        createdScenes: { id: string }[],
        parsedData: ParsedStoryData,
        savedCharacters: Character[],
        styleDetail?: string | null,
        stylePreset?: string | null
    ): SpeechTrack[] {
        const speechTracks: SpeechTrack[] = [];

        // 1. Group panels by sceneId
        const panelsBySceneId = new Map<string, CreatedPanel[]>();
        for (const p of createdPanels) {
            if (p.sceneId) {
                const list = panelsBySceneId.get(p.sceneId) || [];
                list.push(p);
                panelsBySceneId.set(p.sceneId, list);
            }
        }

        // 2. Narration Tracks
        if (parsedData.scenes) {
            for (let i = 0; i < parsedData.scenes.length; i++) {
                const parsedScene = parsedData.scenes[i];
                if (!createdScenes[i]) continue;

                const sceneId = createdScenes[i].id;
                const scenePanels = panelsBySceneId.get(sceneId) || [];
                scenePanels.sort((a, b) => a.order - b.order);

                if (parsedScene.narrationSegments && parsedScene.narrationSegments.length > 0) {
                    for (const seg of parsedScene.narrationSegments) {
                        if (seg.startPanelIndex < 0 || seg.startPanelIndex >= scenePanels.length) continue;
                        const endIndex = Math.min(seg.endPanelIndex, scenePanels.length - 1);

                        speechTracks.push({
                            id: uuidv4(),
                            type: 'narration',
                            speakerName: seg.speakerName || "旁白",
                            text: seg.text,
                            voiceConfig: { voiceId: "default" },
                            emotion: seg.emotion,
                            startPanelId: scenePanels[seg.startPanelIndex].id,
                            endPanelId: scenePanels[endIndex].id,
                            status: 'pending',
                            startTime: 0,
                            duration: 0
                        });
                    }
                }
            }
        }

        // 3. Dialogue Tracks
        const domainCharacters = transformCharacters(savedCharacters);
        for (const panel of createdPanels) {
            if (panel.dialogue) {
                const panelDialogueTracks = planSpeechTimeline(
                    {
                        id: panel.id,
                        dialogue: panel.dialogue,
                        charactersOnScreen: deserializeList(panel.charactersOnScreen),
                        emotion: panel.emotion,
                        soundDesignSpec: null
                    },
                    domainCharacters,
                    styleDetail,
                    stylePreset
                );
                speechTracks.push(...panelDialogueTracks);
            }
        }

        return speechTracks;
    }

    private static async _saveAudioPlan(
        episodeId: string,
        newTracks: SpeechTrack[],
        editingBuffer: number,
        targetDuration: number,
        clearExisting: boolean
    ) {
        await prisma.$transaction(async (tx) => {
            let existingPlan: AudioDirectorPlan | null = null;
            if (!clearExisting) {
                const currentEp = await tx.episode.findUnique({ where: { id: episodeId }, select: { audioDirectorPlan: true } });
                if (currentEp?.audioDirectorPlan) {
                    try {
                        existingPlan = JSON.parse(currentEp.audioDirectorPlan);
                    } catch (e) { /* ignore */ }
                }
            }

            const newPlan: AudioDirectorPlan = existingPlan || {
                speechTracks: []
            };

            if (clearExisting || !newPlan.speechTracks) {
                newPlan.speechTracks = newTracks;
            } else {
                newPlan.speechTracks = [...(newPlan.speechTracks || []), ...newTracks];
            }

            await tx.episode.update({
                where: { id: episodeId },
                data: {
                    status: "STORY_READY",
                    editingBuffer,
                    effectiveDuration: Math.round(targetDuration * editingBuffer),
                    audioDirectorPlan: JSON.stringify(newPlan)
                },
            });
        }, TRANSACTION_TIMEOUTS.QUICK);
    }

    private static async _fetchCompleteStoryData(
        storyId: string,
        episodeId: string,
        seriesId: string | undefined | null,
        savedCharacters: Character[],
        createdEpisodeItems: EpisodeItem[],
        sceneCount: number,
        panelCount: number
    ) {
        const completeStory = await prisma.story.findUnique({
            where: { id: storyId },
            include: {
                scenes: {
                    orderBy: { order: "asc" },
                    include: {
                        panels: { orderBy: { order: "asc" } },
                        episodeLocation: true,
                    },
                },
            },
        });

        // Re-fetch characters to get the updated voice configs
        const updatedCharacters = await prisma.character.findMany({
            where: { episodeId },
            include: {
                defaultForm: true
            },
        });

        // Detect new characters/scenes for potential promotion
        const newCharacters = seriesId
            ? updatedCharacters.filter(c => !c.seriesCharacterId).map(c => ({
                id: c.id,
                name: c.name,
                description: c.description,
                appearance: c.appearance,
            }))
            : [];

        const newScenes = seriesId && completeStory
            ? completeStory.scenes.filter(s => !s.episodeLocation?.seriesLocationId).map(s => ({
                id: s.id,
                name: s.name,
                setting: getSceneLocationSetting(s),
                description: s.description,
            }))
            : [];

        return {
            story: completeStory,
            characters: transformCharacters(updatedCharacters),
            sceneCount,
            panelCount,
            newCharacters,
            newScenes,
            newItems: createdEpisodeItems.filter(item => !item.seriesItemId).map(item => ({
                id: item.id,
                name: item.name,
                description: item.description,
                category: item.category,
            })),
        };
    }
}




