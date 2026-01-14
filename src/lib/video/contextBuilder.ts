
import prisma from "@/lib/db";
import { DEFAULT_VIDEO_MODEL } from "@/lib/constants";
import { getVideoModelCapabilities, snapDuration } from "@/lib/modelCapabilities";
import { getVideoAdapter } from "@/lib/videoAdapters";
import { resolveVideoStyleContext } from '@/lib/video/styleContext';
import { generateShotSpecFromPanel, type PanelInput } from "@/lib/story/motionPlanner";

// Initialize adapters
import { buildKeyframeSegments, parsePanelKeyframes } from "@/lib/panels/keyframes";
import type { Panel } from "@prisma/client";

// Initialize adapters
import '@/lib/videoAdapters/localAdapter';
import '@/lib/videoAdapters/volcengineAdapter';
import '@/lib/videoAdapters/sora2Adapter';
import '@/lib/videoAdapters/gptproto';
import '@/lib/videoAdapters/yunwu';

interface ExtendedPanel extends Panel {
    visualEnrichment?: string;
}

export async function prepareVideoGenerationContext(
    panelId: string,
    overrideModel?: string,
    skipInference?: boolean
) {
    const panel = await prisma.panel.findUnique({
        where: { id: panelId },
        include: {
            scene: {
                include: {
                    episodeLocation: true,
                    items: true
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

    // Resolve effective style context (Episode > Series > Presets)
    if (!episode) {
        throw new Error(`Episode not found for panel ${panelId}`);
    }
    // Type assertion valid as we select all style-related fields required by the resolver
    const styleContext = resolveVideoStyleContext(episode as any);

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
    let sceneDescription = panel.scene?.episodeLocation
        ? `${panel.scene.episodeLocation.name}: ${panel.scene.episodeLocation.setting}`
        : null;

    if (panel.scene?.items && panel.scene.items.length > 0) {
        const itemDesc = panel.scene.items.map(i => `${i.name} (${i.description})`).join(", ");
        sceneDescription = sceneDescription ? `${sceneDescription}. Props: ${itemDesc}` : `Props: ${itemDesc}`;
    }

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
            charactersOnScreen = Array.from(new Set(foundNames)).join(", ");
        }
    }

    const panelInput: PanelInput = {
        id: panel.id,
        action: panel.action || "",
        emotion: panel.emotion || null,
        cameraType: panel.cameraType || null,
        cameraMotion: panel.cameraMotion || null,
        imageUrl: panel.imageUrl || null,
        videoDuration: panel.targetVideoDuration || 5, // Use targetVideoDuration (float)
        videoModel: selectedModel,
        enableModelAudio: (episodeVideoConfig?.enableModelAudio ?? true),
        visualEnrichment: (panel as ExtendedPanel).visualEnrichment ? JSON.parse((panel as ExtendedPanel).visualEnrichment!) : null,
        styleConfig: {
            colorContext: styleContext.colorContext,
            lightingContext: styleContext.lightingContext,
            textureContext: styleContext.textureContext,
            cameraContext: styleContext.cameraContext,
            globalTone: styleContext.globalTone
        },
        aspectRatio: styleContext.aspectRatio,
        styleDetail: styleContext.styleDetail,
        globalNegativePrompt: styleContext.globalNegativePrompt,

        // Context params
        characterReferenceUrl,
        charactersOnScreen,
        sceneDescription,
        previousShotContext: null // Note: To support chain context, we'd need to fetch previous panel. Skipping for single panel generation.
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
            skipInference: skipInference ?? false,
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

    // Extract systemPrompt from vendorParams if available (for dryrun display)
    const systemPrompt = (shotSpec.vendorParams as any)?._systemPrompt;

    return {
        prompt: shotSpec.inputs.positivePrompt,
        shotSpec,
        model: selectedModel,
        inputs,
        systemPrompt
    };
}
