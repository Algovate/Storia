/**
 * Config Mapper - Loads panel data and creates default configs
 */

import type { Character, Episode, Panel } from "@/types/episode";
import type { PanelAnalysisInput, CharacterForAnalysis, VideoDirectorConfig } from "./types";
import { loadImageAsBase64 } from "@/lib/panels/generation";
import { buildDefaultVideoConfig } from "@/lib/ai/videoConfigBuilder";
import { isContinuationChain } from "@/lib/panels/chain";

/**
 * Load episode data and transform into PanelAnalysisInput format
 */
export async function loadPanelDataForAnalysis(
    episode: Episode & {
        panels: Panel[];
        characters?: Character[];
        story?: {
            scenes?: {
                id: string;
                mood: string | null;
                setting: string | null;
            }[];
        } | null;
    },
    panelsToProcess: Panel[]
): Promise<PanelAnalysisInput[]> {
    return Promise.all(panelsToProcess.map(async (p) => {
        const allPanels = episode.panels || [];
        const panelIndex = allPanels.findIndex(panel => panel.id === p.id);
        const prevPanel = panelIndex > 0 ? allPanels[panelIndex - 1] : null;
        const nextPanel = panelIndex < allPanels.length - 1 ? allPanels[panelIndex + 1] : null;

        // Find scene for this panel
        const scene = episode.story?.scenes?.find(s => s.id === p.sceneId) || episode.story?.scenes?.[0];

        // Load image data if imageUrl exists
        let imageData: string | null = null;
        if (p.imageUrl) {
            imageData = (await loadImageAsBase64(p.imageUrl)) || null;
        }

        // Find characters for this panel (if dialogue exists)
        // Convert Prisma character data to CharacterForAnalysis format
        const characters: CharacterForAnalysis[] = (episode.characters || []).map(char => ({
            id: char.id,
            name: char.name,
            gender: char.gender || null,
            ageRange: char.ageRange || null,
            profession: char.profession || null,
            personality: char.personality,
            voiceConfig: typeof char.voiceConfig === 'string'
                ? char.voiceConfig
                : (char.voiceConfig ? JSON.stringify(char.voiceConfig) : null),
            voiceId: char.voiceId || null,
        }));

        return {
            id: p.id,
            order: p.order,
            action: p.action,
            emotion: p.emotion,
            dialogue: p.dialogue,
            actionSemantic: p.actionSemantic || null,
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
                cameraMotion: prevPanel.cameraMotion || null,
                transitionType: prevPanel.transitionType || null,
            } : null,
            nextPanel: nextPanel ? {
                action: nextPanel.action,
                emotion: nextPanel.emotion,
            } : null,
            currentConfig: {
                duration: p.videoDuration || null,
                cameraMotion: p.cameraMotion || null,
                cameraAngle: p.cameraAngle || null,
                transitionType: p.transitionType || null,
                rhythmTag: p.rhythmTag || null,
            },
            durationLocked: p.durationLocked ?? false,
            soundDesignSpec: typeof p.soundDesignSpec === 'string'
                ? p.soundDesignSpec
                : (p.soundDesignSpec ? JSON.stringify(p.soundDesignSpec) : null),
            // Extension and scene relationship fields
            previousPanelId: p.previousPanelId,
            chainType: p.chainType || null,
            isSceneStart: !prevPanel || prevPanel.sceneId !== p.sceneId,
            isSceneEnd: !nextPanel || nextPanel.sceneId !== p.sceneId,
            isExtension: isContinuationChain(p),
        };
    }));
}

/**
 * Create a default configuration for a panel when AI analysis fails
 */
export function createDefaultConfig(
    panel: PanelAnalysisInput,
    scope: "audio" | "video" | "all",
    reasoning: string
): VideoDirectorConfig {
    const defaultConfig = buildDefaultVideoConfig(panel.id, {
        currentConfig: panel.currentConfig
    });
    defaultConfig.reasoning = reasoning;

    // Preserve existing sound design if scope includes audio
    if (scope === "all" || scope === "audio") {
        if (panel.soundDesignSpec) {
            try {
                defaultConfig.soundDesign = JSON.parse(panel.soundDesignSpec);
            } catch {
                // Ignore parse errors
            }
        }
    }
    return defaultConfig;
}
