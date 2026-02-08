import prisma from "@/lib/infra/db";
import { Prisma, Character, EpisodeItem } from "@prisma/client";
import { transformCharacters } from "@/lib/characters/utils";

import { v4 as uuidv4 } from 'uuid';
import type { ParsedStoryData, ParsedCharacter, ParsedScene } from "@/lib/types/story";
import { SeriesService } from "@/lib/episode/services/seriesService";
import type { AudioDirectorPlan, SpeechTrack } from "@/types/audioDirectorPlan";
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

        // Progress callback wrapper that accumulates data and calls external callback
        const progressCallback = async (progress: SaveProgress) => {
            mergeProgress(saveProgress, progress);

            // Call external progress callback if provided (after transaction completes)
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

        let story: { id: string };
        let savedCharacters: Character[] = [];
        let createdEpisodeItems: EpisodeItem[] = [];
        let sceneCount = 0;
        let panelCount = 0;

        try {
            // Transaction 1: Clear existing data
            await prisma.$transaction(async (tx) => {
                await tx.story.deleteMany({ where: { episodeId } });
                await tx.panel.deleteMany({ where: { episodeId } });
                await tx.episodeLocation.deleteMany({ where: { episodeId } });
                await tx.episodeItem.deleteMany({ where: { episodeId } });

                // Clear characters only if clearExisting is true (default behavior)
                // When clearExisting is false, existing characters are preserved for updates
                if (clearExisting) {
                    await tx.character.deleteMany({ where: { episodeId } });
                }
            }, TRANSACTION_TIMEOUTS.QUICK);

            // Transaction 2: Create story
            story = await prisma.$transaction(async (tx) => {
                const storyData: Parameters<typeof tx.story.create>[0]["data"] = {
                    episodeId,
                    rawText,
                    storySummary: script?.storySummary || null,
                };
                return await tx.story.create({ data: storyData });
            }, TRANSACTION_TIMEOUTS.QUICK);
            createdResources.storyId = story.id;

            // Transaction 3: Create characters and items (they are independent)
            const characterProgress: SaveProgress = {};
            const itemProgress: SaveProgress = {};

            const { savedChars, createdItems } = await prisma.$transaction(async (tx) => {
                // Create characters (collect progress internally, don't call external callback in transaction)
                const chars = await createCharacters(
                    tx,
                    episodeId,
                    parsedData.characters || [],
                    seriesCharacterMap,
                    clearExisting ? [] : existingCharacters,
                    createProgressCollector(characterProgress)
                );

                // Create items (collect progress internally, don't call external callback in transaction)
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

            savedCharacters = savedChars;
            createdEpisodeItems = createdItems;
            createdResources.characterIds = savedCharacters.map(c => c.id);
            createdResources.itemIds = createdEpisodeItems.map(i => i.id);

            // Report progress after transaction completes
            if (Object.keys(characterProgress).length > 0) {
                await progressCallback(characterProgress);
            }
            if (Object.keys(itemProgress).length > 0) {
                await progressCallback(itemProgress);
            }

            // Transaction 4: Create scenes (and episode locations)
            const sceneProgress: SaveProgress = {};

            const { createdScenes, panelsData } = await prisma.$transaction(async (tx) => {
                return await createScenes(
                    tx,
                    story.id,
                    episodeId,
                    parsedData.scenes || [],
                    seriesLocationMap,
                    createdEpisodeItems,
                    createProgressCollector(sceneProgress)
                );
            }, TRANSACTION_TIMEOUTS.SCENES);

            sceneCount = createdScenes.length;
            createdResources.sceneIds = createdScenes.map(s => s.id);

            // Report scenes progress after transaction completes
            if (Object.keys(sceneProgress).length > 0) {
                await progressCallback(sceneProgress);
            }

            // Transaction 5: Create panels (batch operation)
            const { count: createdPanelCount, panels: createdPanels } = await prisma.$transaction(async (tx) => {
                return await createPanels(
                    tx,
                    episodeId,
                    panelsData,
                    narrationPreference
                );
            }, TRANSACTION_TIMEOUTS.PANELS);

            panelCount = createdPanelCount;




            panelCount = createdPanelCount;

            // --- Process Decoupled Narration (SpeechTracks) ---
            const speechTracks: SpeechTrack[] = [];

            // 1. Group panels by sceneId for easy access
            const panelsBySceneId = new Map<string, CreatedPanel[]>();
            for (const p of createdPanels) {
                if (p.sceneId) {
                    const list = panelsBySceneId.get(p.sceneId) || [];
                    list.push(p);
                    panelsBySceneId.set(p.sceneId, list);
                }
            }

            // 2. Iterate scenes and map narration segments
            if (parsedData.scenes) {
                for (let i = 0; i < parsedData.scenes.length; i++) {
                    const parsedScene = parsedData.scenes[i];
                    // createdScenes[i] corresponds to parsedData.scenes[i] due to sequential creation
                    if (!createdScenes[i]) continue;

                    const sceneId = createdScenes[i].id;
                    const scenePanels = panelsBySceneId.get(sceneId) || [];
                    // Ensure panels are sorted by order
                    scenePanels.sort((a, b) => a.order - b.order);

                    if (parsedScene.narrationSegments && parsedScene.narrationSegments.length > 0) {
                        for (const seg of parsedScene.narrationSegments) {
                            // Validate indices
                            if (seg.startPanelIndex < 0 || seg.startPanelIndex >= scenePanels.length) continue;
                            const endIndex = Math.min(seg.endPanelIndex, scenePanels.length - 1);

                            const startPanelId = scenePanels[seg.startPanelIndex].id;
                            const endPanelId = scenePanels[endIndex].id;

                            speechTracks.push({
                                id: uuidv4(),
                                type: 'narration',
                                speakerName: seg.speakerName || "旁白",
                                text: seg.text,
                                voiceConfig: {
                                    // Default/Placeholders - will be refined by AudioDirector
                                    voiceId: "default",
                                },
                                emotion: seg.emotion,
                                startPanelId,
                                endPanelId,
                                status: 'pending'
                            });
                        }
                    }
                }
            }

            // 3. Iterate all panels to find Dialogue and generate tracks
            // We use planSpeechTimeline to generate initial estimates
            for (const panel of createdPanels) {
                if (panel.dialogue) {
                    // We need characters for this panel to assign speaker correctly
                    // We can use updatedCharacters which enables looking up by name
                    // But planSpeechTimeline expects Character objects.
                    // We should filter characters that might be in this scene?
                    // Actually planSpeechTimeline just needs a list of candidate characters.
                    // We can pass all episode characters.

                    // Check if we have any character info relative to this panel
                    // The panel object from createPanels doesn't have the full relation loaded usually,
                    // but we have updatedCharacters constant from above?
                    // Wait, updatedCharacters is fetched AFTER this transaction block in the original code.
                    // We need to fetch characters inside the transaction or reuse savedCharacters
                }
            }

            // Transaction 6: Update episode status and save AudioDirectorPlan
            await prisma.$transaction(async (tx) => {
                const targetDuration = episode?.targetDuration || EPISODE_DEFAULTS.targetDuration;

                // Fetch existing plan to merge if needed (though usually null at this stage)
                // For now, we assume we are initializing or appending.
                // Since this is saveSavedStory, we might be overwriting.
                // If clearExisting is true, we should overwrite.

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
                    version: "1.0",
                    segments: [],
                    speechTracks: []
                };

                // Append new tracks
                // If we are re-parsing, we might want to clean up old narration tracks for these scenes?
                // Depending on clearExisting. If true, clean all.
                const allNewTracks = [...speechTracks];

                // Generate dialogue tracks using the actual saved characters
                // We use savedCharacters which were returned from the previous transaction
                // We need to transform them to match the expected Domain Character type (parsed voiceConfig)
                const domainCharacters = transformCharacters(savedCharacters);

                for (const panel of createdPanels) {
                    if (panel.dialogue) {
                        const panelDialogueTracks = planSpeechTimeline(
                            {
                                id: panel.id,
                                dialogue: panel.dialogue,
                                charactersOnScreen: deserializeList(panel.charactersOnScreen),
                                emotion: panel.emotion,
                                soundDesignSpec: null // Initial creation, no spec yet
                            },
                            domainCharacters,
                            episode?.styleDetail, // Optional context
                            episode?.stylePreset
                        );
                        allNewTracks.push(...panelDialogueTracks);
                    }
                }

                if (clearExisting || !newPlan.speechTracks) {
                    newPlan.speechTracks = allNewTracks;
                } else {
                    newPlan.speechTracks = [...(newPlan.speechTracks || []), ...allNewTracks];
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
            // This helps prevent orphaned data, but the caller should still handle the error
            if (createdResources.storyId || createdResources.characterIds.length > 0 ||
                createdResources.itemIds.length > 0 || createdResources.sceneIds.length > 0) {
                logger.info(`[StoryService] Attempting to clean up partially created resources...`);
                await cleanupCreatedResources(episodeId, createdResources);
            }

            // Re-throw to let caller handle (they may want to retry or show error to user)
            throw error;
        }

        // Auto-configure voices (post-transaction)


        // Fetch complete data to return
        const completeStory = await prisma.story.findUnique({
            where: { id: story.id },
            include: {
                scenes: {
                    orderBy: { order: "asc" },
                    include: {
                        panels: { orderBy: { order: "asc" } },
                        episodeLocation: true, // Needed for promotion logic below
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

        // Detect new characters/scenes (not bound to series) for potential promotion
        const newCharacters = episode?.seriesId
            ? updatedCharacters.filter(c => !c.seriesCharacterId).map(c => ({
                id: c.id,
                name: c.name,
                description: c.description,
                appearance: c.appearance,
            }))
            : [];

        const newScenes = episode?.seriesId && completeStory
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
            // New: assets that can be promoted to series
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
}




