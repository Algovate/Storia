/**
 * Data fetching and panel preparation for Video Director analysis
 */

import prisma from "@/lib/db";
import { loadImageAsBase64 } from "@/lib/panels/generation";
import type { CharacterForAnalysis, PanelAnalysisInput } from "./types";
import type { PanelChainType } from "@/types/episode";
import { isContinuationChain } from "@/lib/panels/chain";

/**
 * Raw panel data from database
 */
interface RawPanelData {
    id: string;
    order: number;
    action: string;
    emotion: string | null;
    dialogue: string | null;
    actionSemantic: string | null;
    cameraType: string | null;
    cameraAngle: string | null;
    rhythmTag: string | null;
    sceneId: string | null;
    imageUrl: string | null;
    videoDuration: number | null;
    durationLocked: boolean;
    cameraMotion: string | null;
    transitionType: string | null;
    soundDesignSpec: string | null;
    previousPanelId: string | null;
    chainType: PanelChainType | null;
}

/**
 * Raw character data from database
 */
interface RawCharacterData {
    id: string;
    name: string;
    gender: string | null;
    ageRange: string | null;
    profession: string | null;
    personality: string | null;
    voiceConfig: unknown;
    voiceId: string | null;
}

/**
 * Scene data from database
 */
interface SceneData {
    id: string;
    mood: string | null;
    setting: string | null;
}

/**
 * Episode data with related entities
 */
export interface EpisodeWithPanels {
    id: string;
    panels: RawPanelData[];
    characters: RawCharacterData[];
    story: {
        scenes: SceneData[];
    } | null;
}

/**
 * Fetch episode with all data needed for analysis
 */
export async function fetchEpisodeWithPanels(episodeId: string): Promise<EpisodeWithPanels | null> {
    const episode = await prisma.episode.findUnique({
        where: { id: episodeId },
        include: {
            panels: {
                orderBy: { order: "asc" },
                select: {
                    id: true,
                    order: true,
                    action: true,
                    emotion: true,
                    dialogue: true,
                    actionSemantic: true,
                    cameraType: true,
                    cameraAngle: true,
                    rhythmTag: true,
                    sceneId: true,
                    imageUrl: true,
                    videoDuration: true,
                    durationLocked: true,
                    cameraMotion: true,
                    transitionType: true,
                    soundDesignSpec: true,
                    previousPanelId: true,
                    chainType: true,
                }
            },
            characters: {
                select: {
                    id: true,
                    name: true,
                    gender: true,
                    ageRange: true,
                    profession: true,
                    personality: true,
                    voiceConfig: true,
                    voiceId: true,
                }
            },
            story: {
                include: {
                    scenes: {
                        orderBy: { order: "asc" },
                        select: {
                            id: true,
                            mood: true,
                            setting: true,
                        }
                    }
                }
            }
        }
    });

    if (!episode) return null;

    return {
        id: episode.id,
        panels: episode.panels,
        characters: episode.characters,
        story: episode.story,
    };
}

/**
 * Filter panels based on request parameters
 */
export function filterPanels(
    panels: RawPanelData[],
    filterPanelIds?: string[],
    filterSceneIds?: string[]
): RawPanelData[] {
    let result = panels;

    if (filterPanelIds && filterPanelIds.length > 0) {
        result = result.filter(p => filterPanelIds.includes(p.id));
    }
    if (filterSceneIds && filterSceneIds.length > 0) {
        result = result.filter(p => p.sceneId && filterSceneIds.includes(p.sceneId));
    }

    return result;
}

/**
 * Convert raw characters to CharacterForAnalysis format
 */
function convertCharacters(characters: RawCharacterData[]): CharacterForAnalysis[] {
    return characters.map(char => ({
        id: char.id,
        name: char.name,
        gender: char.gender,
        ageRange: char.ageRange,
        profession: char.profession,
        personality: char.personality,
        voiceConfig: typeof char.voiceConfig === 'string'
            ? char.voiceConfig
            : (char.voiceConfig ? JSON.stringify(char.voiceConfig) : null),
        voiceId: char.voiceId,
    }));
}

/**
 * Build panel analysis inputs with context and image data
 */
export async function buildPanelAnalysisInputs(
    episode: EpisodeWithPanels,
    panelsToAnalyze: RawPanelData[]
): Promise<PanelAnalysisInput[]> {
    const allPanels = episode.panels;
    const characters = convertCharacters(episode.characters);
    const scenes = episode.story?.scenes || [];

    return Promise.all(panelsToAnalyze.map(async (p) => {
        const panelIndex = allPanels.findIndex(panel => panel.id === p.id);
        const prevPanel = panelIndex > 0 ? allPanels[panelIndex - 1] : null;
        const nextPanel = panelIndex < allPanels.length - 1 ? allPanels[panelIndex + 1] : null;

        // Find scene for this panel
        const scene = scenes.find(s => s.id === p.sceneId) || scenes[0];

        // Load image data if imageUrl exists
        let imageData: string | null = null;
        if (p.imageUrl) {
            imageData = (await loadImageAsBase64(p.imageUrl)) || null;
        }

        return {
            id: p.id,
            order: p.order,
            action: p.action,
            emotion: p.emotion,
            dialogue: p.dialogue,
            actionSemantic: p.actionSemantic,
            cameraType: p.cameraType,
            cameraAngle: p.cameraAngle,
            rhythmTag: p.rhythmTag,
            sceneId: p.sceneId,
            sceneMood: scene?.mood || null,
            sceneSetting: scene?.setting || null,
            imageUrl: p.imageUrl,
            imageData,
            characters,
            prevPanel: prevPanel ? {
                action: prevPanel.action,
                emotion: prevPanel.emotion,
                cameraMotion: prevPanel.cameraMotion,
                transitionType: prevPanel.transitionType,
            } : null,
            nextPanel: nextPanel ? {
                action: nextPanel.action,
                emotion: nextPanel.emotion,
            } : null,
            currentConfig: {
                duration: p.videoDuration,
                cameraMotion: p.cameraMotion,
                cameraAngle: p.cameraAngle,
                transitionType: p.transitionType,
                rhythmTag: p.rhythmTag,
            },
            durationLocked: p.durationLocked,
            soundDesignSpec: p.soundDesignSpec,
            // Extension and scene relationship fields
            previousPanelId: p.previousPanelId,
            chainType: p.chainType,
            isSceneStart: !prevPanel || prevPanel.sceneId !== p.sceneId,
            isSceneEnd: !nextPanel || nextPanel.sceneId !== p.sceneId,
            isExtension: isContinuationChain(p),
        };
    }));
}
