/**
 * Config Mapper - Loads panel data and creates default configs
 */

import type { Character, Episode, Panel } from "@/types/episode";
import type { PanelAnalysisInput, CharacterForAnalysis, VideoDirectorConfig } from "./types";
import { loadImageAsBase64, loadImageAsBase64ForPerception } from "@/lib/panels/generation";
import { buildDefaultVideoConfig } from "@/lib/ai/videoConfigBuilder";
import { getContinuationChainContext } from "@/lib/panels/chainCalculation";
import { getAnalysisConfig } from "@/lib/config/server";

/**
 * Infer MIME type from image URL extension
 */
function inferMimeTypeFromUrl(imageUrl: string): string {
    const url = imageUrl.toLowerCase();
    if (url.endsWith(".jpg") || url.endsWith(".jpeg")) return "image/jpeg";
    if (url.endsWith(".png")) return "image/png";
    if (url.endsWith(".webp")) return "image/webp";
    if (url.endsWith(".gif")) return "image/gif";
    // Default to PNG if extension is unknown
    return "image/png";
}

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
    panelsToProcess: Panel[],
    options?: { perceptionImage?: { enabled?: boolean } }
): Promise<PanelAnalysisInput[]> {
    const analysisConfig = getAnalysisConfig().ai_analysis;
    const perceptionConfig = analysisConfig.perception_image || {
        enabled: false,
        max_width: 768,
        max_height: 768,
        format: "jpeg",
        quality: 65,
    };
    const overrideEnabled = typeof options?.perceptionImage?.enabled === "boolean"
        ? options.perceptionImage.enabled
        : undefined;
    const perceptionEnabled = overrideEnabled ?? perceptionConfig.enabled;

    const allPanels = episode.panels || [];
    const chainPanels = allPanels.map(panel => ({
        id: panel.id,
        previousPanelId: panel.previousPanelId,
        chainType: panel.chainType || null,
        action: panel.action,
        targetVideoDuration: panel.targetVideoDuration ?? null,
        videoDuration: panel.videoDuration ?? null,
        order: panel.order,
    }));
    const chainContextById = new Map<string, ReturnType<typeof getContinuationChainContext>>();
    for (const panel of chainPanels) {
        chainContextById.set(panel.id, getContinuationChainContext(panel, chainPanels));
    }

    return Promise.all(panelsToProcess.map(async (p) => {
        const panelIndex = allPanels.findIndex(panel => panel.id === p.id);
        const prevPanel = panelIndex > 0 ? allPanels[panelIndex - 1] : null;
        const nextPanel = panelIndex < allPanels.length - 1 ? allPanels[panelIndex + 1] : null;
        const chainContext = chainContextById.get(p.id) || null;

        // Find scene for this panel
        const scene = episode.story?.scenes?.find(s => s.id === p.sceneId) || episode.story?.scenes?.[0];

        // Load image data if imageUrl exists
        let imageData: string | null = null;
        let imageMimeType: string | null = null;
        if (p.imageUrl) {
            if (perceptionEnabled) {
                const processed = await loadImageAsBase64ForPerception(
                    p.imageUrl,
                    {
                        maxWidth: perceptionConfig.max_width,
                        maxHeight: perceptionConfig.max_height,
                        format: perceptionConfig.format === "png" ? "png" : "jpeg",
                        quality: perceptionConfig.quality,
                    }
                );
                if (processed) {
                    imageData = processed.data;
                    imageMimeType = processed.mimeType;
                } else {
                    // Fallback: load without transform and infer mime type from URL
                    imageData = (await loadImageAsBase64(p.imageUrl)) || null;
                    if (imageData) {
                        imageMimeType = inferMimeTypeFromUrl(p.imageUrl);
                    }
                }
            } else {
                // Load without transform and infer mime type from URL
                imageData = (await loadImageAsBase64(p.imageUrl)) || null;
                if (imageData) {
                    imageMimeType = inferMimeTypeFromUrl(p.imageUrl);
                }
            }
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
            imageMimeType,
            endImageUrl: p.endImageUrl || null,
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
            isExtension: !!chainContext?.isInChain,
            chainContext: chainContext || undefined,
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
