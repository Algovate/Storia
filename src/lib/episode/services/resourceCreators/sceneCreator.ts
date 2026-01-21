/**
 * Scene Creation Module
 * 
 * Handles creation of scenes and episode locations during story parsing.
 */

import type { Prisma, SeriesLocation, EpisodeItem } from "@prisma/client";
import type { ParsedScene, ParsedPanel } from "@/lib/types/story";
import { findBestMatch } from "../utils/seriesMatcher";
import { serializeList } from "../utils/serialization";
import type { SaveProgress } from "../storyService";
import { logger } from "@/lib/infra/logger";

export interface SceneCreationResult {
    createdScenes: Array<{ id: string; order: number }>;
    panelsData: Array<{ sceneId: string; panelData: ParsedPanel; order: number }>;
    locationsMatched: Array<{ name: string; seriesName: string; method: string }>;
    scenesCreated: Array<{ name: string; panelCount?: number }>;
}

/**
 * Create scenes and episode locations (without panels)
 * Returns created scenes and panels data to be created in a separate transaction
 */
export async function createScenes(
    tx: Prisma.TransactionClient,
    storyId: string,
    episodeId: string,
    scenes: ParsedScene[],
    seriesLocationMap: Map<string, SeriesLocation>,
    episodeItems: EpisodeItem[] = [],
    onProgress?: (progress: SaveProgress) => void | Promise<void>
): Promise<SceneCreationResult> {
    const createdLocations = new Map<string, string>(); // setting string -> episodeLocationId
    const locationsMatched: Array<{ name: string; seriesName: string; method: string }> = [];
    const scenesCreated: Array<{ name: string; panelCount?: number }> = [];
    const createdScenes: Array<{ id: string; order: number }> = [];
    const panelsData: Array<{ sceneId: string; panelData: ParsedPanel; order: number }> = [];
    let panelOrder = 0;

    for (let i = 0; i < scenes.length; i++) {
        const sceneData = scenes[i];
        const { seriesLocation, matchMethod } = findSeriesLocationForScene(
            sceneData,
            i,
            seriesLocationMap
        );
        
        // Record location match if found
        if (seriesLocation && matchMethod !== "none") {
            const locationName = sceneData.setting || sceneData.name || `场景 ${i + 1}`;
            locationsMatched.push({
                name: locationName,
                seriesName: seriesLocation.name,
                method: matchMethod
            });
        }

        // Create or reuse episode location
        const episodeLocationId = await getOrCreateEpisodeLocation(
            tx,
            episodeId,
            sceneData,
            seriesLocation,
            createdLocations
        );

        // Detect relevant items in the scene
        const matchedItems = findItemsInScene(sceneData, episodeItems);

        // Update episode location if series location was matched
        if (seriesLocation?.id && episodeLocationId) {
            await updateEpisodeLocationSeriesLink(tx, episodeLocationId, seriesLocation.id);
        }

        // Create scene
        // Note: setting is now stored in EpisodeLocation, not Scene
        const scene = await tx.scene.create({
            data: {
                storyId: storyId,
                order: i,
                name: sceneData.name || `场景 ${i + 1}`,
                description: sceneData.description,
                mood: sceneData.mood,
                // setting removed - location information is now in EpisodeLocation
                episodeLocationId: episodeLocationId,
                evidenceRefs: serializeList(sceneData.evidenceRefs),
                evidenceNote: sceneData.evidenceNote || null,
                sceneReason: sceneData.sceneReason || null,
                items: {
                    connect: matchedItems.map(item => ({ id: item.id }))
                }
            },
        });

        createdScenes.push({ id: scene.id, order: i });

        // Collect panel data for later batch creation
        for (const panelData of sceneData.panels) {
            panelsData.push({
                sceneId: scene.id,
                panelData,
                order: panelOrder++
            });
        }
        
        // Record scene creation
        scenesCreated.push({
            name: sceneData.name || `场景 ${i + 1}`,
            panelCount: sceneData.panels.length
        });
    }

    // Report progress for scenes (internal callback only, no external calls)
    if (onProgress) {
        await onProgress({
            locationsMatched: locationsMatched.length > 0 ? locationsMatched : undefined,
            scenesCreated: scenesCreated.length > 0 ? scenesCreated : undefined
        });
    }

    return {
        createdScenes,
        panelsData,
        locationsMatched,
        scenesCreated
    };
}

/**
 * Find the best matching series location for a scene
 */
function findSeriesLocationForScene(
    sceneData: ParsedScene,
    _index: number,
    seriesLocationMap: Map<string, SeriesLocation>
): { seriesLocation: SeriesLocation | undefined; matchMethod: string } {
    let seriesLocation: SeriesLocation | undefined;
    let matchMethod = "none";

    // Priority 1: Explicit AI Ref
    if (sceneData.seriesLocationRef) {
        seriesLocation = seriesLocationMap.get(sceneData.seriesLocationRef);
        if (seriesLocation) {
            matchMethod = "explicit_ref";
            logger.debug(`[StoryService] Bound scene "${sceneData.name}" to series location "${seriesLocation.name}" (Explicit Ref)`);
        }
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
        const searchName = sceneData.seriesLocationName || sceneData.name || "";
        if (searchName) {
            const bestMatchName = findBestMatch(searchName, Array.from(seriesLocationMap.keys()));
            if (bestMatchName) {
                seriesLocation = seriesLocationMap.get(bestMatchName);
                matchMethod = `fuzzy_match (${bestMatchName})`;
                logger.debug(`[StoryService] Bound scene "${sceneData.name}" to series location "${seriesLocation?.name}" (Fuzzy Name: ${searchName} -> ${bestMatchName})`);
            }
        }
    }

    // Priority 4: Fuzzy Setting Match
    if (!seriesLocation && sceneData.setting) {
        const bestMatchSetting = findBestMatch(sceneData.setting, Array.from(seriesLocationMap.keys()));
        if (bestMatchSetting) {
            seriesLocation = seriesLocationMap.get(bestMatchSetting);
            matchMethod = `fuzzy_setting_match (${bestMatchSetting})`;
            logger.debug(`[StoryService] Bound scene "${sceneData.name}" to series location "${seriesLocation?.name}" (Fuzzy Setting: ${sceneData.setting} -> ${bestMatchSetting})`);
        }
    }

    return { seriesLocation, matchMethod };
}

/**
 * Get or create an episode location for a scene setting
 */
async function getOrCreateEpisodeLocation(
    tx: Prisma.TransactionClient,
    episodeId: string,
    sceneData: ParsedScene,
    seriesLocation: SeriesLocation | undefined,
    createdLocations: Map<string, string>
): Promise<string | null> {
    const settingKey = sceneData.setting?.trim();
    if (!settingKey) return null;

    // Check if we already created an EpisodeLocation for this setting string in this batch
    const existingLocationId = createdLocations.get(settingKey);
    if (existingLocationId) {
        return existingLocationId;
    }

    // Create new EpisodeLocation
    const locData = {
        episodeId,
        name: seriesLocation ? seriesLocation.name : settingKey,
        description: seriesLocation?.description || `From scene setting: ${settingKey}`,
        setting: settingKey,
        seriesLocationId: seriesLocation?.id || null,
        imageUrl: seriesLocation?.imageUrl || null,
        imageData: seriesLocation?.imageData || null,
    };

    const newLoc = await tx.episodeLocation.create({ data: locData });
    createdLocations.set(settingKey, newLoc.id);
    logger.debug(`[StoryService] Created auto-location "${newLoc.name}" for setting "${settingKey}"`);

    return newLoc.id;
}

/**
 * Find items that appear in a scene based on text matching
 */
function findItemsInScene(sceneData: ParsedScene, episodeItems: EpisodeItem[]): EpisodeItem[] {
    const searchText = (sceneData.name + " " + sceneData.description + " " + (sceneData.setting || "")).toLowerCase();
    const panelsText = sceneData.panels
        .map(p => (p.action || "") + " " + (p.dialogue || "") + " " + (p.narration || ""))
        .join(" ")
        .toLowerCase();
    const totalText = searchText + " " + panelsText;

    return episodeItems.filter(item => totalText.includes(item.name.toLowerCase()));
}

/**
 * Update episode location to link to series location if not already linked
 */
async function updateEpisodeLocationSeriesLink(
    tx: Prisma.TransactionClient,
    episodeLocationId: string,
    seriesLocationId: string
): Promise<void> {
    const episodeLoc = await tx.episodeLocation.findUnique({
        where: { id: episodeLocationId },
        select: { seriesLocationId: true },
    });
    if (episodeLoc && episodeLoc.seriesLocationId !== seriesLocationId) {
        await tx.episodeLocation.update({
            where: { id: episodeLocationId },
            data: { seriesLocationId },
        });
    }
}
