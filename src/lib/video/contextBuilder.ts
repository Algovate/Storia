
import prisma from "@/lib/db";
import { DEFAULT_VIDEO_MODEL } from "@/lib/constants";
import { getVideoModelCapabilities, snapDuration } from "@/lib/modelCapabilities";
import { getVideoAdapter } from "@/lib/videoAdapters";
import { generateShotSpecFromPanel } from "@/lib/story/motionPlanner";
import { getCinematicStylePrompt } from "@/types/style";
import { buildKeyframeSegments, parsePanelKeyframes } from "@/lib/panels/keyframes";
import type { Panel } from "@prisma/client";
import type { VideoShotSpec } from "@/types/shotSpec";

// Initialize adapters
import '@/lib/videoAdapters/localAdapter';
import '@/lib/videoAdapters/volcengineAdapter';
import '@/lib/videoAdapters/sora2Adapter';
import '@/lib/videoAdapters/gptproto';


interface ExtendedPanel extends Panel {
    visualEnrichment?: string;
}

function toPanelInput(
    panel: Panel,
    model: string,
    episodeConfig?: { enableModelAudio?: boolean },
    allPanels?: Panel[],
    styleConfig?: {
        colorContext?: string | null;
        lightingContext?: string | null;
        textureContext?: string | null;
        cameraContext?: string | null;
        globalTone?: string | null;
    },
    aspectRatio?: string | null,
    styleDetail?: string | null,
    globalNegativePrompt?: string | null
) {
    const soundSpec = panel.soundDesignSpec ? JSON.parse(panel.soundDesignSpec as string) : {};
    const enableModelAudio = soundSpec.enableModelAudio !== undefined
        ? soundSpec.enableModelAudio
        : (episodeConfig?.enableModelAudio ?? true);

    return {
        id: panel.id,
        action: panel.action || "",
        emotion: panel.emotion || "",
        cameraType: panel.cameraType || "",
        cameraMotion: panel.cameraMotion || "",
        imageUrl: panel.imageUrl || "",
        videoDuration: panel.targetVideoDuration || 5,
        videoModel: model,
        enableModelAudio,
        visualEnrichment: (panel as ExtendedPanel).visualEnrichment ? JSON.parse((panel as ExtendedPanel).visualEnrichment!) : null,
        styleConfig,
        aspectRatio,
        styleDetail,
        globalNegativePrompt,
    };
}

export async function prepareVideoGenerationContext(
    panelId: string,
    overrideModel?: string
) {
    const panel = await prisma.panel.findUnique({
        where: { id: panelId },
        include: {
            scene: {
                include: {
                    episodeLocation: true
                }
            }
        }
    });

    if (!panel) {
        throw new Error("Panel not found");
    }

    if (!panel.imageUrl) {
        throw new Error("Panel missing imageUrl");
    }

    const episode = await prisma.episode.findUnique({
        where: { id: panel.episodeId },
        select: {
            videoGenerationConfig: true,
            sanitizationConfig: true,
            seriesId: true,
            // Episode-level style fields
            stylePreset: true,
            styleDetail: true,
            aspectRatio: true,
            globalNegativePrompt: true,
            colorPalette: true,
            lightingStyle: true,
            textureStyle: true,
            cinematicStyle: true,
            toneGuideline: true,
            characters: {
                include: {
                    referenceImages: true,
                    seriesCharacter: true
                }
            },
            series: {
                select: {
                    sanitizationConfig: true,
                    stylePreset: true,
                    styleDetail: true,
                    globalNegativePrompt: true,
                    colorPalette: true,
                    lightingStyle: true,
                    textureStyle: true,
                    cinematicStyle: true,
                    toneGuideline: true,
                }
            }
        }
    });

    const episodeVideoConfig = episode?.videoGenerationConfig
        ? JSON.parse(episode.videoGenerationConfig as string)
        : null;

    // Default model if not overridden
    const selectedModel = overrideModel || (episodeVideoConfig?.videoModel) || DEFAULT_VIDEO_MODEL;

    // Import preset configuration
    const { getStylePreset } = await import('@/lib/video/stylePresets');

    // Expand presets to default configs (Episode preset takes priority)
    const episodePreset = getStylePreset(episode?.stylePreset);
    const seriesPreset = getStylePreset(episode?.series?.stylePreset);

    // Merge styleConfig with priority: Episode fields > Series fields > Episode preset > Series preset
    const seriesData = episode?.series;
    const styleConfig = {
        colorContext: (typeof episode?.colorPalette === 'string' ? episode.colorPalette : null)
            || (typeof seriesData?.colorPalette === 'string' ? seriesData.colorPalette : null)
            || episodePreset?.colorPalette
            || seriesPreset?.colorPalette
            || null,
        lightingContext: episode?.lightingStyle
            || seriesData?.lightingStyle
            || episodePreset?.lightingStyle
            || seriesPreset?.lightingStyle
            || null,
        textureContext: episode?.textureStyle
            || seriesData?.textureStyle
            || episodePreset?.textureStyle
            || seriesPreset?.textureStyle
            || null,
        cameraContext: (() => {
            // Use cinematicStyle and expand to prompt
            const style = episode?.cinematicStyle
                || seriesData?.cinematicStyle
                || episodePreset?.cinematicStyle
                || seriesPreset?.cinematicStyle
                || null;
            return style ? getCinematicStylePrompt(style as any) : null;
        })(),
        globalTone: episode?.toneGuideline
            || seriesData?.toneGuideline
            || episodePreset?.toneGuideline
            || seriesPreset?.toneGuideline
            || null,
    };

    // Merge globalNegativePrompt: Episode > Series
    const mergedNegativePrompt = episode?.globalNegativePrompt || seriesData?.globalNegativePrompt || null;

    // Use Episode aspectRatio (Series doesn't have aspectRatio at runtime, it's a default)
    const aspectRatio = episode?.aspectRatio || null;

    // Use styleDetail: Episode > Series
    const styleDetail = episode?.styleDetail || seriesData?.styleDetail || null;

    // Fetch all panels for chain context computation (kept for toPanelInput compatibility)
    const allPanels = await prisma.panel.findMany({
        where: { episodeId: panel.episodeId },
        orderBy: { order: 'asc' },
    });

    // Resolve character consistency reference
    let characterReferenceUrl: string | undefined;
    try {
        if (panel.characterConstraints) {
            const constraints = JSON.parse(panel.characterConstraints);
            const charId = constraints.characterReferenceId;
            if (charId && episode?.characters) {
                const character = episode.characters.find(c => c.id === charId);
                if (character) {
                    const bestImage = character.referenceImages?.find(img => img.isConfirmed && img.imageType === 'portrait')
                        || character.referenceImages?.find(img => img.isConfirmed)
                        || character.referenceImages?.[0];
                    characterReferenceUrl = bestImage?.imageUrl || character.seriesCharacter?.imageUrl || undefined;
                }
            }
        }
    } catch (e) {
        console.warn("[VideoContextBuilder] Failed to parse character constraints:", e);
    }

    const adapter = getVideoAdapter(selectedModel);
    const capabilities = adapter.getCapabilities(selectedModel);
    const modelCaps = getVideoModelCapabilities(selectedModel);

    // Resolve Scene Context
    const sceneDescription = panel.scene?.episodeLocation
        ? `${panel.scene.episodeLocation.name}: ${panel.scene.episodeLocation.setting}`
        : null;

    // Resolve Characters On Screen (Heuristic: Name match in Action or Dialogue)
    // Note: Video generation relies on action, but we check text to identify who is present
    let charactersOnScreen = null;
    if (episode?.characters) {
        const textToAnalyze = ((panel.action || "") + " " + (panel.dialogue || "")).toLowerCase();
        const foundNames = episode.characters
            .filter(c => textToAnalyze.includes(c.name.toLowerCase()))
            .map(c => c.name);

        // If no names found but we have a main character constraint, assume main char
        if (foundNames.length === 0 && characterReferenceUrl) {
            // We don't have main character name handy here easily without more lookup, 
            // but we can try to find the character matching characterReferenceUrl
            // Re-finding is cheap since we have the array
            const match = episode.characters.find(c =>
                c.referenceImages.some(img => img.imageUrl === characterReferenceUrl) || c.seriesCharacter?.imageUrl === characterReferenceUrl
            );
            if (match) foundNames.push(match.name);
        }

        if (foundNames.length > 0) {
            charactersOnScreen = [...new Set(foundNames)].join(", ");
        }
    }

    const panelInput = {
        ...toPanelInput(panel, selectedModel, episodeVideoConfig, allPanels, styleConfig, aspectRatio, styleDetail, mergedNegativePrompt),
        characterReferenceUrl,
        charactersOnScreen,
        sceneDescription,
    };

    const targetDuration = panelInput.videoDuration || 4;
    const maxDuration = capabilities.maxDuration;
    const durationForSegments = targetDuration > maxDuration
        ? targetDuration
        : snapDuration(selectedModel, targetDuration);

    const keyframes = parsePanelKeyframes(panel.keyframes);
    let keyframeSegments = capabilities.supportsKeyframeConstraint
        ? buildKeyframeSegments(panelInput.imageUrl || null, keyframes, durationForSegments, null)
        : [];
    const minSegmentDuration = Math.max(0, modelCaps.minDuration ?? capabilities.minDuration ?? 0);
    if (minSegmentDuration > 0 && keyframeSegments.some(segment => segment.durationSec < minSegmentDuration)) {
        keyframeSegments = [];
    }
    const hasKeyframeSegments = keyframeSegments.length > 0;
    const firstKeyframeSegment = hasKeyframeSegments ? keyframeSegments[0] : null; // Accessing first element safely when length > 0
    const initialDuration = firstKeyframeSegment ? firstKeyframeSegment.durationSec : durationForSegments;
    const initialEndImageUrl = firstKeyframeSegment?.endImageUrl || undefined;

    const initialPanelInput = {
        ...panelInput,
        imageUrl: firstKeyframeSegment?.startImageUrl || panelInput.imageUrl,
        videoDuration: initialDuration,
    };

    // Parse sanitization configs
    let episodeSanitizationConfig = null;
    let seriesSanitizationConfig = null;

    if (episode?.sanitizationConfig) {
        try {
            const configStr = typeof episode.sanitizationConfig === "string"
                ? episode.sanitizationConfig
                : JSON.stringify(episode.sanitizationConfig);
            episodeSanitizationConfig = JSON.parse(configStr);
        } catch {
            // ignore
        }
    }

    const seriesSanitizationRaw = (episode?.series as any)?.sanitizationConfig;
    if (seriesSanitizationRaw) {
        try {
            const configStr = typeof seriesSanitizationRaw === "string"
                ? seriesSanitizationRaw
                : JSON.stringify(seriesSanitizationRaw);
            seriesSanitizationConfig = JSON.parse(configStr);
        } catch {
            // ignore
        }
    }

    const shotSpec = await generateShotSpecFromPanel(
        initialPanelInput,
        {
            model: selectedModel,
            skipInference: false, // For dry run we want normal spec
            endImageUrl: initialEndImageUrl || undefined,
        },
        {
            episode: episodeSanitizationConfig,
            series: seriesSanitizationConfig,
        }
    );

    // Format the result for Dry Run preview
    const inputs: Record<string, any> = {
        imageUrl: panelInput.imageUrl,
        videoDuration: panelInput.videoDuration,
    };
    if (initialEndImageUrl) {
        inputs.endImageUrl = initialEndImageUrl;
    }
    if (characterReferenceUrl) {
        inputs.characterReferenceUrl = characterReferenceUrl;
    }
    if (hasKeyframeSegments) {
        inputs.keyframes = keyframeSegments;
    }
    if (panelInput.aspectRatio) {
        inputs.aspectRatio = panelInput.aspectRatio;
    }

    return {
        prompt: shotSpec.inputs.positivePrompt,
        shotSpec,
        model: selectedModel,
        inputs
    };
}
