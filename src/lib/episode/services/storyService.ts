import prisma from "@/lib/infra/db";
import { Prisma, Character, SeriesCharacter, SeriesLocation, SeriesItem, EpisodeItem } from "@prisma/client";
import { transformCharacters, voiceIdToVoiceConfig } from "@/lib/characters/utils";
import { recommendVoicesBatch, VoiceRecommendParams } from "@/lib/voice/recommender";
import { ParsedStoryData, ParsedCharacter, ParsedScene, EvidenceRef, ParsedItem, ParsedPanel } from "@/lib/types/story";
import { SeriesService } from "@/lib/episode/services/seriesService";
import type { ScriptResult } from "@/types/script";
import { logger } from "@/lib/infra/logger"; // Import logger
import { formatShotTimeline } from "@/lib/video/shotTimelineFormatter";
import { normalizePhasesFromParsedPanel } from "@/lib/video/utils/phaseNormalizer";
import type { ShotTimelinePhase } from "@/types/keyframes";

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
    locationsMatched?: Array<{ name: string; seriesName: string; method: string }>;
}

export class StoryService {
    /**
     * Save parsed story data to the database
     */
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
        const saveProgress: SaveProgress = {
            charactersCreated: [],
            charactersMatched: [],
            charactersUpdated: [],
            itemsCreated: [],
            itemsMatched: [],
            scenesCreated: [],
            locationsMatched: []
        };

        // Progress callback wrapper that accumulates data
        const progressCallback = async (progress: SaveProgress) => {
            if (progress.charactersCreated) {
                saveProgress.charactersCreated!.push(...progress.charactersCreated);
            }
            if (progress.charactersMatched) {
                saveProgress.charactersMatched!.push(...progress.charactersMatched);
            }
            if (progress.charactersUpdated) {
                saveProgress.charactersUpdated!.push(...progress.charactersUpdated);
            }
            if (progress.itemsCreated) {
                saveProgress.itemsCreated!.push(...progress.itemsCreated);
            }
            if (progress.scenesCreated) {
                saveProgress.scenesCreated!.push(...progress.scenesCreated);
            }
            
            // Call external progress callback if provided
            if (onProgress) {
                await onProgress(saveProgress);
            }
        };

        // Use a transaction to ensure all-or-nothing data persistance
        // Note: autoConfigureVoices stays outside because it involves external AI calls
        const { story, characters: savedCharacters, sceneCount, panelCount, createdEpisodeItems } = await prisma.$transaction(async (tx) => {
            // 1. Clear existing data (always clear story, panels, locations, items)
            await tx.story.deleteMany({ where: { episodeId } });
            await tx.panel.deleteMany({ where: { episodeId } });
            await tx.episodeLocation.deleteMany({ where: { episodeId } });
            await tx.episodeItem.deleteMany({ where: { episodeId } });
            
            // Clear characters only if clearExisting is true (default behavior)
            // When clearExisting is false, existing characters are preserved for updates
            if (clearExisting) {
                await tx.character.deleteMany({ where: { episodeId } });
            }

            // 2. Create story
            const storyData: Parameters<typeof tx.story.create>[0]["data"] = {
                episodeId,
                rawText,
                scriptText: script?.scriptText || null,
                scriptBeats: script?.beats ? JSON.stringify(script.beats) : null,
                scriptDetailLevel: script?.detailLevel || null,
            };
            const story = await tx.story.create({
                data: storyData,
            });

            // 3. Create characters
            // If clearExisting is true: all characters were cleared, pass empty array (all will be new)
            // If clearExisting is false: pass existingCharacters to allow matching and updates
            const savedCharacters = await this.createCharacters(
                tx,
                episodeId,
                parsedData.characters || [],
                seriesCharacterMap,
                clearExisting ? [] : existingCharacters,
                progressCallback
            );

            // 3.1 Create items
            let createdEpisodeItems: EpisodeItem[] = [];
            if (parsedData.items) {
                createdEpisodeItems = await this.createItems(
                    tx,
                    episodeId,
                    parsedData.items,
                    seriesItemMap,
                    progressCallback
                );
            }

            // 4. Create scenes and panels
            const { sceneCount, panelCount } = await this.createScenesAndPanels(
                tx,
                story.id,
                episodeId,
                parsedData.scenes,
                seriesLocationMap,
                narrationPreference,
                createdEpisodeItems,
                progressCallback
            );

            // 5. Update episode status and buffer metadata
            const targetDuration = episode?.targetDuration || 180;
            await tx.episode.update({
                where: { id: episodeId },
                data: {
                    status: "STORY_READY",
                    editingBuffer,
                    effectiveDuration: Math.round(targetDuration * editingBuffer),
                },
            });

            return { story, characters: savedCharacters, sceneCount, panelCount, createdEpisodeItems };
        });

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

    private static async createCharacters(
        tx: Prisma.TransactionClient,
        episodeId: string,
        characters: ParsedCharacter[],
        seriesCharacterMap: Map<string, SeriesCharacter>,
        existingCharacters: Character[],
        onProgress?: (progress: SaveProgress) => void | Promise<void>
    ) {
        const existingMap = new Map(existingCharacters.map((c) => [c.name, c]));
        const saved = await Promise.all(
            characters.map((char, index) =>
                this.upsertCharacter(tx, episodeId, char, index, seriesCharacterMap, existingMap, onProgress)
            )
        );

        const savedIds = new Set(saved.map(c => c.id));
        const idsToRemove = existingCharacters
            .filter((c) => !savedIds.has(c.id))
            .map((c) => c.id);

        if (idsToRemove.length > 0) {
            await tx.character.deleteMany({
                where: { id: { in: idsToRemove } },
            });
        }

        return saved;
    }

    private static async createScenesAndPanels(
        tx: Prisma.TransactionClient,
        storyId: string,
        episodeId: string,
        scenes: ParsedScene[],
        seriesLocationMap: Map<string, SeriesLocation>,
        narrationPreference: "auto" | "low" | "none",
        episodeItems: EpisodeItem[] = [],
        onProgress?: (progress: SaveProgress) => void | Promise<void>
    ) {
        let panelOrder = 0;
        let totalPanels = 0;
        const createdLocations = new Map<string, string>(); // setting string -> episodeLocationId
        const batchPanelsData: Prisma.PanelCreateManyInput[] = [];
        const locationsMatched: Array<{ name: string; seriesName: string; method: string }> = [];
        const scenesCreated: Array<{ name: string; panelCount?: number }> = [];

        for (let i = 0; i < scenes.length; i++) {
            const sceneData = scenes[i];
            let matchMethod = "none";

            // Priority 1: Explicit AI Ref
            let seriesLocation = sceneData.seriesLocationRef
                ? seriesLocationMap.get(sceneData.seriesLocationRef)
                : undefined;

            if (seriesLocation) {
                matchMethod = "explicit_ref";
                logger.debug(`[StoryService] Bound scene "${sceneData.name}" to series location "${seriesLocation.name}" (Explicit Ref)`);
            }

            // Priority 2: Exact Name Match
            if (!seriesLocation && sceneData.seriesLocationName) {
                seriesLocation = seriesLocationMap.get(sceneData.seriesLocationName);
                if (seriesLocation) {
                    matchMethod = "exact_name";
                    logger.debug(`[StoryService] Bound scene "${sceneData.name}" to series location "${seriesLocation.name}" (Exact Name)`);
                }
            }

            // Priority 3: Fuzzy Name Match
            if (!seriesLocation) {
                // Try matching scene name or provided location name against series location names
                const searchName = sceneData.seriesLocationName || sceneData.name || "";
                if (searchName) {
                    const bestMatchName = StoryService.findBestMatch(searchName, Array.from(seriesLocationMap.keys()));

                    if (bestMatchName) {
                        seriesLocation = seriesLocationMap.get(bestMatchName);
                        matchMethod = `fuzzy_match (${bestMatchName})`;
                        logger.debug(`[StoryService] Bound scene "${sceneData.name}" to series location "${seriesLocation?.name}" (Fuzzy Name: ${searchName} -> ${bestMatchName})`);
                    }
                }
            }

            // Priority 4: Fuzzy Setting Match (Try to match the scene 'setting' text to a Series Location Name)
            // e.g. Scene Setting: "Dark Forest" -> matches Series Location "The Dark Forest"
            if (!seriesLocation && sceneData.setting) {
                const bestMatchSetting = StoryService.findBestMatch(sceneData.setting, Array.from(seriesLocationMap.keys()));
                if (bestMatchSetting) {
                    seriesLocation = seriesLocationMap.get(bestMatchSetting);
                    matchMethod = `fuzzy_setting_match (${bestMatchSetting})`;
                    logger.debug(`[StoryService] Bound scene "${sceneData.name}" to series location "${seriesLocation?.name}" (Fuzzy Setting: ${sceneData.setting} -> ${bestMatchSetting})`);
                }
            }
            
            // Record location match if found
            if (seriesLocation && matchMethod !== "none") {
                const locationName = sceneData.setting || sceneData.name || `场景 ${i + 1}`;
                locationsMatched.push({
                    name: locationName,
                    seriesName: seriesLocation.name,
                    method: matchMethod
                });
            }

            // --- Episode Location Logic (New: Auto-create local resources) ---
            let episodeLocationId: string | null = null;
            const settingKey = sceneData.setting?.trim();

            if (settingKey) {
                // Check if we already created an EpisodeLocation for this setting string in this batch
                if (createdLocations.has(settingKey)) {
                    episodeLocationId = createdLocations.get(settingKey)!;
                } else {
                    // Create new EpisodeLocation
                    // If we matched a SeriesLocation, use its metadata
                    const locData = {
                        episodeId,
                        name: seriesLocation ? seriesLocation.name : settingKey, // Use Series name if matched, else raw setting
                        description: seriesLocation?.description || `From scene setting: ${settingKey}`,
                        setting: settingKey, // The raw trigger
                        seriesLocationId: seriesLocation?.id || null, // Link to source if available
                        imageUrl: seriesLocation?.imageUrl || null,
                        imageData: seriesLocation?.imageData || null, // Clone image data immediately for local use
                    };

                    const newLoc = await tx.episodeLocation.create({ data: locData });
                    episodeLocationId = newLoc.id;
                    createdLocations.set(settingKey, newLoc.id);
                    logger.debug(`[StoryService] Created auto-location "${newLoc.name}" for setting "${settingKey}"`);
                }
            }

            // Detect relevant items in the scene
            const matchedItems = episodeItems.filter(item => {
                const searchText = (sceneData.name + " " + sceneData.description + " " + (sceneData.setting || "")).toLowerCase();
                // Check Panels too
                const panelsText = sceneData.panels.map(p => (p.action || "") + " " + (p.dialogue || "") + " " + (p.narration || "")).join(" ").toLowerCase();
                const totalText = searchText + " " + panelsText;
                return totalText.includes(item.name.toLowerCase());
            });

            // If we have seriesLocation but episodeLocation doesn't have it, update episodeLocation
            if (seriesLocation?.id && episodeLocationId) {
                const episodeLoc = await tx.episodeLocation.findUnique({
                    where: { id: episodeLocationId },
                    select: { seriesLocationId: true },
                });
                if (episodeLoc && episodeLoc.seriesLocationId !== seriesLocation.id) {
                    await tx.episodeLocation.update({
                        where: { id: episodeLocationId },
                        data: { seriesLocationId: seriesLocation.id },
                    });
                }
            }

            const scene = await tx.scene.create({
                data: {
                    storyId: storyId,
                    order: i,
                    name: sceneData.name || `场景 ${i + 1}`,
                    description: sceneData.description,
                    mood: sceneData.mood,
                    setting: sceneData.setting || seriesLocation?.setting,
                    episodeLocationId: episodeLocationId, // Link to local resource (which may reference SeriesLocation)
                    evidenceRefs: this.serializeList(sceneData.evidenceRefs),
                    evidenceNote: sceneData.evidenceNote || null,
                    sceneReason: sceneData.sceneReason || null,
                    items: {
                        connect: matchedItems.map(item => ({ id: item.id }))
                    }
                },
            });

            // SceneReferenceImage vs EpisodeLocation:
            // - EpisodeLocation: Stores location resources that can be shared across multiple scenes (primary source for location consistency)
            // - SceneReferenceImage: Only for scene-specific composition references (scene-specific visual guide), not for location consistency
            // 
            // Priority in panel generation (see panels/generation.ts:448-458):
            // 1. SceneReferenceImage (if confirmed) - for scene-specific composition
            // 2. EpisodeLocation.imageUrl - for location consistency (preferred for location references)
            //
            // We only create SceneReferenceImage if:
            // - The series location has an image AND
            // - We want to create a scene-specific snapshot (for backward compatibility or special composition needs)
            // Otherwise, the EpisodeLocation image (already created above) will be used as the location reference.
            //
            // Note: For new scenes, we prioritize EpisodeLocation. SceneReferenceImage is kept for backward compatibility
            // and for cases where a scene needs a specific composition guide that differs from the shared location image.
            if (seriesLocation && (seriesLocation.imageUrl || seriesLocation.imageData) && episodeLocationId) {
                // Only create SceneReferenceImage if EpisodeLocation doesn't already have the image
                // This avoids redundancy while maintaining backward compatibility
                const episodeLocation = await tx.episodeLocation.findUnique({
                    where: { id: episodeLocationId },
                    select: { imageUrl: true }
                });

                // If EpisodeLocation doesn't have an image yet, create SceneReferenceImage as a snapshot
                // This ensures backward compatibility for UI that expects scene.referenceImage
                if (!episodeLocation?.imageUrl) {
                    await tx.sceneReferenceImage.create({
                        data: {
                            sceneId: scene.id,
                            imageUrl: seriesLocation.imageUrl || "",
                            thumbnailUrl: seriesLocation.thumbnailUrl,
                            imageData: seriesLocation.imageData,
                            isConfirmed: true,
                        }
                    });
                }
            }

            for (const panelData of sceneData.panels) {
                // Ensure dialogue and narration are mutually exclusive
                const dialogue = panelData.dialogue || null;
                const narration = (!dialogue && panelData.narration && narrationPreference !== "none")
                    ? panelData.narration
                    : null;

                // shotTimeline is logged via logger.debug if needed (not shown in console)

                batchPanelsData.push({
                    episodeId,
                    sceneId: scene.id,
                    order: panelOrder++,
                    action: panelData.action,
                    evidenceRefs: this.serializeList(panelData.evidenceRefs),
                    shotReason: panelData.shotReason || null,
                    emotion: panelData.emotion,
                    cameraType: panelData.cameraType,
                    cameraAngle: panelData.cameraAngle || "eye-level",
                    rhythmTag: "normal",
                    dialogue,
                    narration,
                    targetVideoDuration: panelData.estimatedDuration || 10,
                    transitionType: "cut",
                    cameraMotion: "static",
                    charactersOnScreen: this.serializeList(panelData.charactersOnScreen),
                    characterConstraints: panelData.characterConstraints
                        ? JSON.stringify(panelData.characterConstraints)
                        : null,
                    promptConstraints: panelData.promptConstraints
                        ? JSON.stringify(panelData.promptConstraints)
                        : null,
                    // Map structured shot timeline to both fields
                    shotTimeline: panelData.shotTimeline && panelData.shotTimeline.length > 0
                        ? formatShotTimeline(normalizePhasesFromParsedPanel(panelData.shotTimeline))
                        : null,
                    shotTimelinePlanJson: panelData.shotTimeline
                        ? JSON.stringify({
                            phases: normalizePhasesFromParsedPanel(panelData.shotTimeline),
                            phaseCount: panelData.shotTimeline.length,
                            reasoning: "Generated during story parsing"
                        })
                        : null,
                    status: "PENDING"
                });
                totalPanels++;
            }
            
            // Record scene creation
            scenesCreated.push({
                name: sceneData.name || `场景 ${i + 1}`,
                panelCount: sceneData.panels.length
            });
        }

        if (batchPanelsData.length > 0) {
            await tx.panel.createMany({
                data: batchPanelsData
            });
        }

        // Report progress
        if (onProgress) {
            await onProgress({
                locationsMatched: locationsMatched.length > 0 ? locationsMatched : undefined,
                scenesCreated: scenesCreated.length > 0 ? scenesCreated : undefined
            });
        }

        return { sceneCount: scenes.length, panelCount: totalPanels };
    }

    /**
     * Helper to serialize string arrays, Evidence arrays, or single strings into JSON
     */
    private static serializeList(data: string | string[] | EvidenceRef[] | undefined | null): string | null {
        if (!data) return null;
        return Array.isArray(data)
            ? JSON.stringify(data)
            : (typeof data === "string" ? JSON.stringify([data]) : null);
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
                        const voiceConfig = voiceIdToVoiceConfig(voice.voiceId);
                        await prisma.character.update({
                            where: { id: char.id },
                            data: {
                                voiceId: voice.voiceId,
                                voiceConfig: JSON.stringify(voiceConfig),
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

    /**
     * Upsert a single character, handling series binding and lazy cloning
     */
    private static async upsertCharacter(
        tx: Prisma.TransactionClient,
        episodeId: string,
        char: ParsedCharacter,
        index: number,
        seriesCharacterMap: Map<string, SeriesCharacter>,
        existingMap: Map<string, Character>,
        onProgress?: (progress: { charactersCreated?: Array<{ name: string; isNew: boolean }>; charactersMatched?: Array<{ name: string; seriesName: string; method: string }>; charactersUpdated?: Array<{ name: string }> }) => void | Promise<void>
    ) {
        // Match Logic:
        // 1. Explicit AI Ref (seriesCharacterRef)
        // 2. Exact Name Match
        // 3. Fuzzy Name Match (Levenshtein distance)

        const { matched: seriesCharacter, method: matchMethod } = StoryService.matchToSeries(
            char.name,
            char.seriesCharacterRef,
            seriesCharacterMap,
            StoryService.findBestMatch
        );

        if (seriesCharacter) {
            logger.debug(`[StoryService] Bound "${char.name}" to series character "${seriesCharacter.name}" via ${matchMethod}`);
            
            // Report match to progress callback
            if (onProgress && matchMethod !== "none") {
                await onProgress({
                    charactersMatched: [{
                        name: char.name,
                        seriesName: seriesCharacter.name,
                        method: matchMethod
                    }]
                });
            }
        }

        const existing = existingMap.get(char.name);
        // Note: We don't push to retainedIds here directly because strict mode prevents modifying pass-by-reference simple arrays cleanly across async boundaries without side-effects.
        // Instead, the calling function should reconstruct retained logic or we handle it differently.
        // Wait, the original code pushed to `retainedIds` inside the map.
        // I need to return the ID so the caller can track it, or pass the array.
        // Since I can't pass `retainedIds` easily to update it (unless I wrap it), let's return the character AND handle retained IDs in the parent.
        // Actually, the simplest way is to fetch the fresh list after creation or rely on the returned object.

        const colors =
            Array.isArray(char.colors)
                ? char.colors.join(", ")
                : (char.colors || existing?.colors || seriesCharacter?.colors || "");

        const data = {
            episodeId,
            name: char.name,
            description: char.description || existing?.description || seriesCharacter?.description || null,
            appearance: char.appearance || existing?.appearance || seriesCharacter?.appearance || "",
            clothing: char.clothing || existing?.clothing || seriesCharacter?.clothing || "",
            colors,
            isMain: index === 0,
            gender: char.gender || existing?.gender || seriesCharacter?.gender || null,
            ageRange: char.ageRange || existing?.ageRange || seriesCharacter?.ageRange || null,
            profession: char.profession || existing?.profession || seriesCharacter?.profession || null,
            storyRole: char.storyRole || existing?.storyRole || seriesCharacter?.storyRole || null,
            personality: char.personality || existing?.personality || seriesCharacter?.personality || null,
            background: existing?.background || seriesCharacter?.background || null,
            voiceConfig: existing?.voiceConfig || seriesCharacter?.voiceConfig || null,
            seriesCharacterId: seriesCharacter?.id || existing?.seriesCharacterId || null,
        };

        if (existing) {
            const updated = await tx.character.update({
                where: { id: existing.id },
                data,
            });
            
            // Report update to progress callback
            if (onProgress) {
                await onProgress({
                    charactersUpdated: [{ name: char.name }]
                });
            }
            
            return updated;
        }

        const newChar = await tx.character.create({ data });
        
        // Report creation to progress callback
        if (onProgress) {
            await onProgress({
                charactersCreated: [{ name: char.name, isNew: true }]
            });
        }

        // Lazy Clone: If we matched a Series Character and they have an image, copy it.
        if (seriesCharacter && (seriesCharacter.imageUrl || seriesCharacter.imageData)) {
            logger.debug(`[StoryService] Lazy cloning reference image for "${newChar.name}" from series.`);
            await tx.referenceImage.create({
                data: {
                    characterId: newChar.id,
                    imageUrl: seriesCharacter.imageUrl || "",
                    thumbnailUrl: seriesCharacter.thumbnailUrl,
                    imageData: seriesCharacter.imageData,
                    imageType: "sheet",
                    isConfirmed: true,
                }
            });
        }

        return newChar;
    }

    private static levenshteinDistance(a: string, b: string): number {
        const matrix = [];

        for (let i = 0; i <= b.length; i++) {
            matrix[i] = [i];
        }

        for (let j = 0; j <= a.length; j++) {
            matrix[0][j] = j;
        }

        for (let i = 1; i <= b.length; i++) {
            for (let j = 1; j <= a.length; j++) {
                if (b.charAt(i - 1) === a.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1, // substitution
                        Math.min(
                            matrix[i][j - 1] + 1, // insertion
                            matrix[i - 1][j] + 1 // deletion
                        )
                    );
                }
            }
        }

        return matrix[b.length][a.length];
    }

    /**
     * Find best fuzzy match for a name from a list of candidates
     * Returns the matched name if distance is within threshold, otherwise null
     */
    /**
     * Generic function to match an item to a series resource
     * Returns the matched resource and the method used
     */
    private static matchToSeries<T>(
        name: string,
        explicitRef: string | undefined,
        seriesMap: Map<string, T>,
        findBestMatchFn: (name: string, candidates: string[]) => string | null
    ): { matched: T | undefined; method: string } {
        let matched: T | undefined;
        let method = "none";

        // 1. Explicit Ref
        if (explicitRef) {
            matched = seriesMap.get(explicitRef);
            if (matched) method = "explicit_ref";
        }

        // 2. Exact Name Match
        if (!matched) {
            matched = seriesMap.get(name);
            if (matched) method = "exact_name";
        }

        // 3. Fuzzy Match
        if (!matched) {
            const bestMatch = findBestMatchFn(name, Array.from(seriesMap.keys()));
            if (bestMatch) {
                matched = seriesMap.get(bestMatch);
                method = `fuzzy_match (${bestMatch})`;
            }
        }

        return { matched, method };
    }

    private static findBestMatch(name: string, candidates: string[]): string | null {
        if (!name || !candidates.length) return null;

        const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, '');
        const target = normalize(name);

        let bestMatch = null;
        let minDistance = Infinity;

        // Threshold: Allow 1 edit per 4 characters, roughly. 
        // For short names (3-4 chars), allow 1 edit.
        // For longer names, allow a bit more flexibility.
        const maxDistance = Math.max(2, Math.floor(target.length / 3));

        for (const candidate of candidates) {
            const normalizedCandidate = normalize(candidate);

            // Optimization: check exact substring inclusion first (e.g. "Li" in "Officer Li")
            if (normalizedCandidate.includes(target) || target.includes(normalizedCandidate)) {
                // Check if the length difference is reasonable to consider it a match
                if (Math.abs(normalizedCandidate.length - target.length) <= 3) {
                    return candidate;
                }
            }

            const dist = StoryService.levenshteinDistance(target, normalizedCandidate);
            if (dist < minDistance && dist <= maxDistance) {
                minDistance = dist;
                bestMatch = candidate;
            }
        }

        return bestMatch;
    }


    private static async createItems(
        tx: Prisma.TransactionClient,
        episodeId: string,
        items: ParsedItem[],
        seriesItemMap: Map<string, SeriesItem>,
        onProgress?: (progress: SaveProgress) => void | Promise<void>
    ): Promise<EpisodeItem[]> {
        const itemsMatched: Array<{ name: string; seriesName: string; method: string }> = [];
        const itemsCreated: Array<{ name: string; type?: string }> = [];
        
        const itemsToCreate = items.map((item) => {
            const { matched: seriesItem, method: matchMethod } = StoryService.matchToSeries(
                item.name,
                item.seriesItemRef,
                seriesItemMap,
                StoryService.findBestMatch
            );

            if (seriesItem) {
                logger.debug(`[StoryService] Bound item "${item.name}" to series item "${seriesItem.name}" via ${matchMethod}`);
                itemsMatched.push({
                    name: item.name,
                    seriesName: seriesItem.name,
                    method: matchMethod
                });
            }

            itemsCreated.push({
                name: item.name,
                type: item.type
            });

            return {
                episodeId,
                name: item.name,
                description: item.description,
                category: item.type,
                seriesItemId: seriesItem?.id,
                imageUrl: seriesItem?.imageUrl,
                thumbnailUrl: seriesItem?.thumbnailUrl,
                imageData: seriesItem?.imageData,
                isConfirmed: !!seriesItem
            };
        });

        if (itemsToCreate.length > 0) {
            await tx.episodeItem.createMany({
                data: itemsToCreate
            });

            // Report progress
            if (onProgress) {
                await onProgress({
                    itemsMatched: itemsMatched.length > 0 ? itemsMatched : undefined,
                    itemsCreated: itemsCreated.length > 0 ? itemsCreated : undefined
                });
            }

            return tx.episodeItem.findMany({
                where: { episodeId }
            });
        }

        return [];
    }

}
