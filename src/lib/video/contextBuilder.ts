
import prisma from "@/lib/infra/db";
import { DEFAULT_VIDEO_MODEL } from "@/lib/config/constants";
import { getVideoModelCapabilities, snapDuration, snapDurationUp } from "@/lib/modelCapabilities";
import { getVideoModelInfo } from "@/lib/modelCapabilities/loader";
import { getVideoAdapter } from "@/lib/video/adapters";
import { resolveVideoStyleContext } from '@/lib/video/styleContext';
import { generateShotSpecFromPanel, type PanelInput } from "@/lib/story/motionPlanner";
import { parseSoundDesignSpec } from "@/lib/audio/soundDesign";
import { formatShotTimeline } from "@/lib/video/shotTimelineFormatter";
import { getSceneLocationName } from "@/lib/scene/utils";
import { identifyCharactersOnScreen } from "@/lib/characters/utils";
import {
    buildOnlineOmniRefPrompt,
    toOmniRefEpisodeContext
} from "@/lib/video/onlineOmniRefPrompt";
import { collectPanelReferenceImages } from "@/lib/video/referenceCollector";
import {
    buildImageReferencesFromUrls,
    collectPanelMediaReferences,
} from "@/lib/video/reference/mediaReferences";
import {
    normalizeVideoPromptStrategy,
    resolveVideoPromptStrategy,
} from "@/lib/video/reference/strategy";

// Initialize adapters
import { buildKeyframeSegments, parsePanelKeyframes } from "@/lib/panels/keyframes";
import type { Character, Panel } from "@prisma/client";

// Initialize adapters
import '@/lib/video/adapters/loadAdapters';

interface ExtendedPanel extends Panel {
    visualEnrichment?: string;
}

export async function prepareVideoGenerationContext(
    panelId: string,
    overrideModel?: string,
    skipInference?: boolean,
    overrideDuration?: number
) {
    const panel = await prisma.panel.findUnique({
        where: { id: panelId },
        include: {
            scene: {
                include: {
                    episodeLocation: true,
                    items: true,
                    referenceImage: true
                }
            },
            items: true
        }
    });

    if (!panel) {
        throw new Error("Panel not found");
    }

    // if (!panel.imageUrl) {
    //    throw new Error("Panel missing imageUrl");
    // }

    const episode = await prisma.episode.findUnique({
        where: { id: panel.episodeId },
        select: {
            videoGenerationConfig: true,
            sanitizationConfig: true,
            seriesId: true,
            // Episode-level style fields
            referenceStrategy: true,
            representationType: true,
            stylePreset: true,
            styleDetail: true,
            aspectRatio: true,
            globalNegativePrompt: true,
            colorPalette: true,
            lightingStyle: true,
            textureStyle: true,
            cinematicStyle: true,
            toneGuideline: true,
            soraGenerationStyle: true,
            characters: {
                include: {
                    defaultForm: true,
                    seriesCharacter: true
                } as any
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
                    soraGenerationStyle: true,
                }
            }
        }
    });

    const ep = episode as any;

    const episodeVideoConfig = ep?.videoGenerationConfig
        ? JSON.parse(ep.videoGenerationConfig as string)
        : null;

    // Default model if not overridden
    const selectedModel = overrideModel || (episodeVideoConfig?.videoModel) || DEFAULT_VIDEO_MODEL;

    // Resolve effective style context (Episode > Series > Presets)
    if (!ep) {
        throw new Error(`Episode not found for panel ${panelId}`);
    }
    // Link to generated types
    // Using 'as unknown as Episode' because the Prisma partial return type differs slightly 
    // from the domain Entity type (mainly around Json vs Interface fields for config),
    // but the style fields used by resolveVideoStyleContext are compatible strings/scalar values.
    const styleContext = resolveVideoStyleContext(ep);



    // Resolve character consistency reference
    let characterReferenceUrl: string | undefined;
    try {
        const { parseCharacterConstraints, selectCharacterReferenceImage } = await import("@/lib/characters/forms");
        if (panel.characterConstraints) {
            const constraints = parseCharacterConstraints(panel.characterConstraints);
            const charId = constraints?.characterReferenceId;
            if (charId && ep?.characters) {
                const character = ep.characters.find((c: any) => c.id === charId);
                if (character) {
                    const formName = constraints?.characterForms?.[character.name];
                    const imageResult = selectCharacterReferenceImage(character, formName as string | undefined);
                    characterReferenceUrl = imageResult.imageUrl || character.seriesCharacter?.imageUrl || undefined;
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

    // Resolve Characters On Screen
    // Priority 1: Use explicit panel annotation if available
    // Priority 2: Heuristic (Name match in Action or Dialogue)
    // Note: Video generation relies on action, but we check text to identify who is present
    let charactersOnScreen = null;
    if (ep?.characters) {
        const foundCharacters = identifyCharactersOnScreen(
            {
                action: panel.action,
                dialogue: panel.dialogue,
                // narration: panel.narration, // Video gen context builder doesn't strictly use narration for char detection in original logic, but helper supports it. 
                // Original logic was: (panel.action || "") + " " + (panel.dialogue || "")
                // Helper uses all three if present. This is safer/better.
            },
            ep.characters as any[]
        );

        // If no names found but we have a main character constraint, assume main char
        if (foundCharacters.length === 0 && characterReferenceUrl) {
            const match = ep.characters.find((c: any) => {
                const f = c.defaultForm;
                if (!f) return c.seriesCharacter?.imageUrl === characterReferenceUrl;
                return (f.faceSheetImageUrl === characterReferenceUrl ||
                    f.threeViewImageUrl === characterReferenceUrl ||
                    c.seriesCharacter?.imageUrl === characterReferenceUrl
                );
            });
            if (match) foundCharacters.push(match);
        }

        if (foundCharacters.length > 0) {
            // Dedup by ID
            const uniqueChars = Array.from(new Map(foundCharacters.map(c => [c.id, c])).values());

            // Format: "Name (Appearance...)"
            charactersOnScreen = uniqueChars.map(c => {
                // Use series character description/appearance as fallback if episode char doesn't have specific one
                const desc = c.appearance || c.description || c.seriesCharacter?.appearance || c.seriesCharacter?.description || "";
                return desc ? `${c.name} (${desc})` : c.name;
            }).join(", ");

            // Auto-resolve character reference if not explicitly constrained
            if (!characterReferenceUrl) {
                // Prioritize characters that appear early in the text or are 'main' (heuristic: first match)
                for (const char of uniqueChars) {
                    const f = char.defaultForm;
                    // Prioritize face sheet or three view
                    const url = f?.faceSheetImageUrl ||
                        f?.threeViewImageUrl ||
                        char.seriesCharacter?.imageUrl;

                    if (url) {
                        characterReferenceUrl = url;
                        // Use the first confident match
                        break;
                    }
                }
            }
        }
    }

    const allPanels = await prisma.panel.findMany({
        where: { episodeId: panel.episodeId },
        orderBy: { order: "asc" },
        select: {
            order: true,
            videoUrl: true,
            aiVideoUrl: true,
            audioUrl: true,
        }
    });

    // Resolve Previous Shot Context (Find panel with immediately preceding order)
    let previousShotContext = null;
    if (panel.order > 1) { // Assuming 1-based order, or just > min
        const prevPanel = await prisma.panel.findFirst({
            where: {
                episodeId: panel.episodeId,
                order: { lt: panel.order }
            },
            orderBy: { order: 'desc' },
            select: { action: true, scene: { select: { episodeLocation: { select: { name: true } } } } }
        });

        if (prevPanel) {
            const locName = getSceneLocationName(prevPanel.scene) || "Unknown Location";
            previousShotContext = `[Previous Shot]: ${prevPanel.action} at ${locName}`;
        }
    }

    // Use overrideDuration if provided, otherwise fall back to panel.targetVideoDuration
    const baseDuration = overrideDuration !== undefined ? overrideDuration : (panel.targetVideoDuration || 10);

    const configuredStrategy = normalizeVideoPromptStrategy({
        config: episodeVideoConfig as Record<string, unknown> | null,
        legacyReferenceStrategy: episode?.referenceStrategy,
    });
    const modelInfo = getVideoModelInfo(selectedModel);
    const provider = modelInfo.provider || "";
    const resolvedStrategy = resolveVideoPromptStrategy(configuredStrategy, modelCaps, {
        canTransportVideoReferences: provider === "apimart",
        canTransportAudioReferences: false,
    });

    const collectedImageUrls = collectPanelReferenceImages(
        panel as unknown as import("@/lib/video/referenceCollector").PanelWithRelations,
        episode as unknown as import("@/lib/video/referenceCollector").EpisodeWithRelations
    );
    let effectiveImageUrl = panel.imageUrl || null;
    let effectiveImageReferences = buildImageReferencesFromUrls(collectedImageUrls);

    if (panel.shotTimelineGridImageUrl) {
        effectiveImageUrl = panel.shotTimelineGridImageUrl;
        effectiveImageReferences = buildImageReferencesFromUrls([panel.shotTimelineGridImageUrl]);
    } else if (resolvedStrategy.referenceInputMode === "MULTI_IMAGE" && effectiveImageReferences.length > 0) {
        effectiveImageUrl = effectiveImageReferences[0]?.url || effectiveImageUrl;
    } else if (resolvedStrategy.singleImageSource === "SMART_GRID" && panel.shotTimelineGridImageUrl) {
        effectiveImageUrl = panel.shotTimelineGridImageUrl;
        effectiveImageReferences = buildImageReferencesFromUrls([panel.shotTimelineGridImageUrl]);
    }

    const mediaReferences = collectPanelMediaReferences({
        order: panel.order,
        characterReferenceUrl,
        videoUrl: panel.videoUrl,
        aiVideoUrl: panel.aiVideoUrl,
        audioUrl: panel.audioUrl,
    }, allPanels);
    const transportVideoReferences = resolvedStrategy.canTransportVideoReferences
        ? mediaReferences.videoClips
        : [];
    const transportAudioReferences = resolvedStrategy.canTransportAudioReferences
        ? mediaReferences.audioClips
        : [];
    if (mediaReferences.videoClips.length > 0 && !resolvedStrategy.canTransportVideoReferences) {
        resolvedStrategy.fallbackReasons.push("provider_does_not_support_video_reference_transport");
    }
    if (mediaReferences.audioClips.length > 0 && !resolvedStrategy.canTransportAudioReferences) {
        resolvedStrategy.fallbackReasons.push("provider_does_not_support_audio_reference_transport");
    }

    const panelInput: PanelInput = {
        id: panel.id,
        action: panel.action || "",
        emotion: panel.emotion || null,
        cameraType: panel.cameraType || null,
        cameraMotion: panel.cameraMotion || null,
        imageUrl: effectiveImageUrl,
        videoDuration: baseDuration,
        videoModel: selectedModel,
        enableModelAudio: parseSoundDesignSpec(panel.soundDesignSpec)?.enableModelAudio !== undefined
            ? parseSoundDesignSpec(panel.soundDesignSpec)!.enableModelAudio!
            : (episodeVideoConfig?.enableModelAudio ?? false),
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

        // Sora generation style (from Episode or Series)
        soraGenerationStyle: ep?.soraGenerationStyle || ep?.series?.soraGenerationStyle || null,

        // Context params
        characterReferenceUrl,
        charactersOnScreen,
        sceneDescription,

        // Shot Timeline (if available, reformat from JSON to ensure latest format)
        shotTimeline: (() => {
            if (panel.shotTimelinePlanJson) {
                try {
                    const plan = JSON.parse(panel.shotTimelinePlanJson);
                    if (plan?.phases) {
                        return formatShotTimeline(plan.phases);
                    }
                } catch {
                    // fall back to stored string if parse fails
                }
            }
            return panel.shotTimeline || null;
        })(),

        // Representation type from Episode
        representationType: episode?.representationType || null,
        prebuiltVideoPrompt: resolvedStrategy.promptStrategy === "OMNI_REF"
            ? buildOnlineOmniRefPrompt({
                scene: panel.scene,
                panel,
                characters: (episode?.characters as Character[]) || [],
                episodeContext: toOmniRefEpisodeContext({
                    stylePreset: episode?.stylePreset,
                    styleDetail: episode?.styleDetail,
                    colorPalette: episode?.colorPalette,
                    lightingStyle: episode?.lightingStyle,
                    textureStyle: episode?.textureStyle,
                    cinematicStyle: episode?.cinematicStyle,
                    toneGuideline: episode?.toneGuideline,
                    globalNegativePrompt: styleContext.globalNegativePrompt,
                    representationType: episode?.representationType || null,
                }),
                fallbackAction: panel.action || "",
                mediaReferencePolicy: resolvedStrategy.mediaReferencePolicy,
                references: {
                    images: effectiveImageReferences,
                    videoClips: mediaReferences.videoClips,
                    audioClips: mediaReferences.audioClips,
                },
            })
            : null,
        promptStrategy: resolvedStrategy.promptStrategy === "OMNI_REF" ? "online-omni_ref" : "auto-template",
        strategyFallbackReasons: resolvedStrategy.fallbackReasons,
        prebuiltImageReferences: effectiveImageReferences,
        prebuiltVideoReferences: transportVideoReferences,
        prebuiltAudioReferences: transportAudioReferences,
    };

    const targetDuration = panelInput.videoDuration || 4;
    const maxDuration = capabilities.maxDuration;
    // Use snapDurationUp if overrideDuration was provided (CLI override), otherwise use snapDuration
    const snapFunction = overrideDuration !== undefined ? snapDurationUp : snapDuration;
    const durationForSegments = targetDuration > maxDuration
        ? targetDuration
        : snapFunction(selectedModel, targetDuration);


    // 获取下一个分镜的首帧（如果启用自动链接）
    let nextPanelImageUrl: string | null = null;
    const { resolveAutoLinkEndFrame } = await import("@/lib/panels/serverUtils");
    // Cast panel to include autoLinkEndFrame since it is in the database schema but might not be in the inferred prisma type from the local context
    nextPanelImageUrl = await resolveAutoLinkEndFrame(panel);


    const keyframes = parsePanelKeyframes(panel.keyframes);
    let keyframeSegments = capabilities.supportsKeyframeConstraint
        ? buildKeyframeSegments(panelInput.imageUrl || null, keyframes, durationForSegments, null, nextPanelImageUrl)
        : [];
    const minSegmentDuration = Math.max(0, modelCaps.minDuration ?? capabilities.minDuration ?? 0);
    if (minSegmentDuration > 0 && keyframeSegments.some(segment => segment.durationSec < minSegmentDuration)) {
        keyframeSegments = [];
    }
    const hasKeyframeSegments = keyframeSegments.length > 0;
    const firstKeyframeSegment = hasKeyframeSegments ? keyframeSegments[0] : null; // Accessing first element safely when length > 0
    const initialDuration = firstKeyframeSegment ? firstKeyframeSegment.durationSec : durationForSegments;
    const initialEndImageUrl = firstKeyframeSegment?.endImageUrl || undefined;

    // Image selection priority (for reference image or start frame depending on model capabilities):
    // For Sora models (supports_start_frame: false): used as reference image
    // For models with supports_start_frame: true: used as start frame (first frame of video)
    // Priority: shotTimelineGridImageUrl > keyframe segment startImageUrl > panel.imageUrl
    const effectiveStartImage = panel.shotTimelineGridImageUrl
        || firstKeyframeSegment?.startImageUrl
        || panelInput.imageUrl;

    const initialPanelInput = {
        ...panelInput,
        imageUrl: effectiveStartImage,
        videoDuration: initialDuration,
    };

    // Apply reference image priority rule for models that support reference images:
    // If using Shot Timeline Grid, clear characterReferenceUrl (models typically support only one reference image)
    // Note: Sora models (supports_start_frame: false) use all images as reference images, not start frames
    if (panel.shotTimelineGridImageUrl) {
        initialPanelInput.characterReferenceUrl = undefined;
    }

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

    // Determine sanitization level
    // Prioritize episode override, otherwise fallback to series config
    const seriesSanitizationRaw = (ep?.series as unknown as { sanitizationConfig: unknown })?.sanitizationConfig;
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
    // Priority: Use shotTimelineGridImageUrl if available, otherwise fall back to panel.imageUrl
    // Note: For Sora models (supports_start_frame: false), this is a reference image, not a start frame
    // Note: For Sora models (supports_start_frame: false), this is a reference image, not a start frame
    const startImageUrl = panel.shotTimelineGridImageUrl || panelInput.imageUrl || undefined;
    const inputs: Record<string, unknown> = {
        imageUrl: startImageUrl,
        startImage: startImageUrl,
        videoDuration: panelInput.videoDuration,
    };
    if (initialEndImageUrl) {
        inputs.endImageUrl = initialEndImageUrl;
    }
    if (initialPanelInput.characterReferenceUrl) {
        inputs.characterReferenceUrl = initialPanelInput.characterReferenceUrl;
    }
    if (hasKeyframeSegments) {
        inputs.keyframes = keyframeSegments;
    }
    if (panelInput.aspectRatio) {
        inputs.aspectRatio = panelInput.aspectRatio;
    }
    // Store shotTimelineGridImageUrl in inputs for DryRunDialog to detect
    if (panel.shotTimelineGridImageUrl) {
        inputs.shotTimelineGridImageUrl = panel.shotTimelineGridImageUrl;
    }

    // Collect all referenced images for Dry Run display
    const relatedReferenceImages: Array<{ data: string; mimeType?: string; label?: string }> = [];

    // Priority: Add Shot Timeline Grid Image first (if available)
    // This should be the primary reference image when shot timeline is used
    if (panel.shotTimelineGridImageUrl) {
        relatedReferenceImages.push({
            data: panel.shotTimelineGridImageUrl,
            label: 'Shot Timeline Grid (参考拼图)',
            mimeType: 'image/jpeg'
        });
    }
    // Add character loras if applicable
    if (ep?.characters) {
        // Simple heuristic: find characters mentioned in the prompt (panel action/dialogue)
        const foundCharacters = ep.characters.filter((c: any) =>
            ((panel.action || "") + " " + (panel.dialogue || "")).toLowerCase().includes(c.name.toLowerCase())
        );

        // Parse character forms mapping from panel constraints
        const { parseCharacterConstraints, parseCharacterForms, selectCharacterReferenceImage } = await import("@/lib/characters/forms");
        const constraints = parseCharacterConstraints(panel.characterConstraints);
        const characterForms = parseCharacterForms(panel.characterConstraints);

        if (panel.characterConstraints) {
            const constraints = JSON.parse(panel.characterConstraints);
            const charId = constraints.characterReferenceId;
            const constrainedChar = ep.characters.find((c: any) => c.id === charId);
            if (constrainedChar && !foundCharacters.find((c: any) => c.id === constrainedChar.id)) {
                foundCharacters.push(constrainedChar);
            }
        }

        const uniqueChars = Array.from(new Map(foundCharacters.map((c: any) => [c.id, c])).values() as IterableIterator<any>);

        for (const char of uniqueChars) {
            const formName = characterForms?.[char.name];
            const imageResult = selectCharacterReferenceImage(char, formName);
            const url = imageResult.imageUrl || char.seriesCharacter?.imageUrl;

            if (url) {
                relatedReferenceImages.push({
                    data: url,
                    label: imageResult.label || char.name,
                    mimeType: "image/png" // Default, URL handled by UI
                });
            }
        }
    }

    // Add Scene/Location reference
    // Priority: referenceImage > episodeLocation
    if (panel.scene?.referenceImage?.imageUrl) {
        relatedReferenceImages.push({
            data: panel.scene.referenceImage.imageUrl,
            label: `Scene: ${panel.scene.name || getSceneLocationName(panel.scene) || 'Scene'}`,
            mimeType: "image/png"
        });
    } else if (panel.scene?.episodeLocation?.imageUrl) {
        relatedReferenceImages.push({
            data: panel.scene.episodeLocation.imageUrl,
            label: `Scene: ${panel.scene.episodeLocation.name}`,
            mimeType: "image/png"
        });
    }

    // Add Item refs (from Scene)
    if (panel.scene?.items) {
        for (const item of panel.scene.items) {
            if (item.imageUrl) {
                // Check dupes (though unlikely with unique IDs, labels might dup)
                const alreadyAdded = relatedReferenceImages.some(r => r.data === item.imageUrl);
                if (!alreadyAdded) {
                    relatedReferenceImages.push({
                        data: item.imageUrl,
                        label: `Item: ${item.name}`,
                        mimeType: "image/png"
                    });
                }
            }
        }
    }

    // Add Item refs (from Panel directly)
    if (panel.items) {
        for (const item of panel.items) {
            if (item.imageUrl) {
                const alreadyAdded = relatedReferenceImages.some(r => r.data === item.imageUrl);
                if (!alreadyAdded) {
                    relatedReferenceImages.push({
                        data: item.imageUrl,
                        label: `Item: ${item.name}`,
                        mimeType: "image/png"
                    });
                }
            }
        }
    }

    // Extract systemPrompt from vendorParams if available (for dryrun display)
    const vendorParams = shotSpec.vendorParams as Record<string, unknown> | undefined;
    const systemPrompt = vendorParams?._systemPrompt as string | undefined;

    return {
        prompt: shotSpec.inputs.positivePrompt,
        shotSpec,
        model: selectedModel,
        inputs,
        systemPrompt,
        referenceImages: relatedReferenceImages,

        // Metadata for dry run display
        mediaType: 'video' as const,
        metadata: {
            panelOrder: panel.order + 1,
            panelAction: panel.action || undefined,
            sceneNumber: panel.scene?.order !== undefined ? panel.scene.order + 1 : undefined,
            sceneName: panel.scene?.name || panel.scene?.episodeLocation?.name || undefined,
            generationType: '视频生成',
        }
    };
}
