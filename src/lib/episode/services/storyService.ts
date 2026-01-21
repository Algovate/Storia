import prisma from "@/lib/infra/db";
import { Prisma, Character, EpisodeItem } from "@prisma/client";
import { transformCharacters } from "@/lib/characters/utils";
import { recommendVoicesBatch, VoiceRecommendParams } from "@/lib/voice/recommender";
import { ParsedStoryData, ParsedCharacter, ParsedScene, ParsedItem, ParsedPanel } from "@/lib/types/story";
import { SeriesService } from "@/lib/episode/services/seriesService";
import type { ScriptResult } from "@/types/script";
import { logger } from "@/lib/infra/logger";
import { formatShotTimeline } from "@/lib/video/shotTimelineFormatter";
import { normalizePhasesFromParsedPanel } from "@/lib/video/utils/phaseNormalizer";
import { mergeProgress, createProgressCollector } from "./utils/progressTracker";
import { cleanupCreatedResources, type CreatedResources } from "./utils/resourceCleanup";
import { createCharacters } from "./resourceCreators/characterCreator";
import { createItems } from "./resourceCreators/itemCreator";
import { createScenes } from "./resourceCreators/sceneCreator";
import { createPanels } from "./resourceCreators/panelCreator";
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
            select: { seriesId: true, targetDuration: true },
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
                    scriptText: script?.scriptText || null,
                    scriptBeats: script?.beats ? JSON.stringify(script.beats) : null,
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
            panelCount = await prisma.$transaction(async (tx) => {
                return await createPanels(
                    tx,
                    episodeId,
                    panelsData,
                    narrationPreference
                );
            }, TRANSACTION_TIMEOUTS.PANELS);

            // Transaction 6: Update episode status
            await prisma.$transaction(async (tx) => {
                const targetDuration = episode?.targetDuration || EPISODE_DEFAULTS.targetDuration;
                await tx.episode.update({
                    where: { id: episodeId },
                    data: {
                        status: "STORY_READY",
                        editingBuffer,
                        effectiveDuration: Math.round(targetDuration * editingBuffer),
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
        await this.autoConfigureVoices(episodeId, savedCharacters, parsedData.characters);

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
            include: { referenceImages: true },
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
                setting: s.setting,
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
     * Auto-configure voices for characters
     */
    private static async autoConfigureVoices(
        episodeId: string,
        dbCharacters: Character[],
        parsedCharacters: ParsedCharacter[]
    ) {
        logger.debug(`[Story Service] Auto-configuring voices for ${dbCharacters.length} characters...`);
        const startTime = Date.now();

        const charactersNeedingVoice = dbCharacters.filter((char) => !char.voiceConfig);
        if (charactersNeedingVoice.length === 0) {
            logger.debug("[Story Service] Voice configuration skipped - all characters already configured.");
            return;
        }

        // Build params for batch recommendation
        const voiceParams: VoiceRecommendParams[] = charactersNeedingVoice.map(char => {
            const parsedChar = parsedCharacters.find(
                (c) => c.name === char.name
            );
            return {
                name: char.name,
                gender: char.gender,
                ageRange: char.ageRange,
                personality: char.personality || parsedChar?.personality,
                description: `${char.appearance} ${char.clothing}`,
                role: char.storyRole,
            };
        });

        // Get batch recommendations (single AI call for all characters)
        try {
            const voiceRecommendations = await recommendVoicesBatch(voiceParams);

            // Update all characters with their voice configurations
            await Promise.all(
                charactersNeedingVoice.map(async (char) => {
                    const voice = voiceRecommendations[char.name];
                    if (voice) {
                        await prisma.character.update({
                            where: { id: char.id },
                            data: {
                                voiceConfig: JSON.stringify({ voiceId: voice.voiceId }),
                            },
                        });
                        logger.debug(`[Story Service] Voice: ${char.name} → ${voice.voiceName} (${voice.reason})`);
                    }
                })
            );

            logger.debug(`[Story Service] Voice configuration completed in ${Date.now() - startTime}ms`);
        } catch (error) {
            logger.error("[Story Service] Voice configuration failed:", error as Error);
            // Don't fail the whole parsing if voice config fails
        }
    }


}
