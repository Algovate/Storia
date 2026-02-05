
import { unifiedAI } from "@/lib/ai/unifiedClient";
import { getAIConfig, getEffectiveModel } from "@/lib/config/server";
import { getSanitizationConfig, sanitizeGenerationText } from "./generationSanitizer"; // Updated relative path from ./generationSanitizer which is in same dir
import { composeStylePrompt, type StyleContext } from "@/lib/style/composer";
import type { ImageGenerationResult } from "@/lib/ai/config";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";
import type { EndFrameEnrichment, KeyframeGenerationContext } from "@/types/keyframes";

// Import types from new location
import type {
    CharacterConstraints,
    PromptConstraints,
    CharacterReferenceInput,
    HighFidelityOptions,
    SceneContext,
    AssemblePayloadInput,
    AssembledPayload,
    ItemGenerationOptions
} from "./generation/types";

// Re-export types for backward compatibility
export type {
    CharacterConstraints,
    PromptConstraints,
    CharacterReferenceInput,
    HighFidelityOptions,
    SceneContext,
    AssemblePayloadInput,
    AssembledPayload,
    ItemGenerationOptions
};

// Import prompt builders
import {
    buildBaseNegativePrompt,
    buildStyleReferenceInstructions,
    buildItemStyleReferenceInstructions,
    buildSceneContextPrompt,
    buildStyleContextPrompt,
    buildCharacterContextHints,
    buildItemContextsPrompt,
    buildNegativeConstraintsPrompt,
    buildDryRunInputs,
    buildLocationPrompt,
    buildScenePrompt,
    buildItemPrompt,
    buildCharacterReferencePrompt,
    buildPanelPrompt,
    detectLightingFromScene,
    adjustCinematicPromptForScene,
    calculateCameraPrompt,
    getStrictNegativePrompt,
    getStrictNoTextInstruction,
    strengthenPrompt
} from "./generation/prompts";

// Import utils
import {
    logImageAudit,
    getTargetModel,
    getTargetModelWithHighFidelity,
    prepareStyleReferenceImages,
    sanitizeTexts,
    generateImageWithAudit,
    preSanitizePanelInputs,
    generateWithRetry,
    sanitizeInputsForRetry,
    generatePanelCinematicPrompt
} from "./generation/utils";

// Import context helpers
import {
    buildAssemblePayloadInput,
    selectCharacterReferenceImages,
    assembleGenerationPayload,
    preparePanelGenerationContext,
    prepareLocationGenerationContext,
    prepareSceneGenerationContext,
    prepareItemGenerationContext,
    prepareCharacterGenerationContext
} from "./generation/context";

// Export context helpers for external use (Dry Run)
export {
    assembleGenerationPayload,
    preparePanelGenerationContext,
    prepareLocationGenerationContext,
    prepareSceneGenerationContext,
    prepareItemGenerationContext,
    prepareCharacterGenerationContext,
    selectCharacterReferenceImages
};


/**
 * Generate a character reference sheet (typically 3-view)
 */
export async function generateReferenceImage(
    characterName: string,
    appearance: string,
    clothing: string,
    colors: string,
    styleContext: StyleContext,
    styleReferenceImages?: string[],
    imageGenModel?: string,
    improvementNote?: string,
    episodeId?: string,
    options?: {
        referenceType?: "style" | "character";
        outputInstruction?: string;
    }
): Promise<ImageGenerationResult> {
    const style = await composeStylePrompt(styleContext);

    // Merge improvement note into appearance if provided
    const finalAppearance = improvementNote
        ? `${appearance}。改进要求：${improvementNote}`
        : appearance;

    // Sanitize inputs in parallel
    const sanitized = await sanitizeTexts([
        { value: finalAppearance, key: "appearance" },
        { value: clothing, key: "clothing" },
        { value: colors, key: "colors" }
    ]);

    const safeAppearance = sanitized.appearance || finalAppearance;
    const safeClothing = sanitized.clothing || clothing;
    const safeColors = sanitized.colors || colors;

    // Get style reference configuration
    const styleRefConfig = getAIConfig().image_generation.style_reference;
    const maxImages = styleRefConfig?.max_images_for_character ?? styleReferenceImages?.length ?? 0;
    const featureExclusion = styleRefConfig?.feature_exclusion ?? true;
    const strength = (styleRefConfig?.strength ?? "light") as "light" | "medium" | "strong";

    // Prepare reference images
    const referenceImages = prepareStyleReferenceImages(styleReferenceImages, maxImages);
    const hasReferences = referenceImages && referenceImages.length > 0;

    // Build prompt
    const prompt = buildCharacterReferencePrompt(
        characterName,
        safeAppearance,
        safeClothing,
        safeColors,
        style,
        hasReferences || false,
        referenceImages?.length || 0,
        strength,
        featureExclusion,
        options?.referenceType,
        options?.outputInstruction
    );

    const targetModel = getTargetModel(imageGenModel);

    return generateImageWithAudit(
        async () => {
            const result = await unifiedAI.models.generateImage({
                prompt,
                referenceImages,
                usageContext: "character_reference",
                modelOverride: targetModel
            });

            return {
                imageData: result.imageData,
                mimeType: result.mimeType,
                prompt,
            };
        },
        {
            episodeId,
            action: "generate_character_ref",
            model: targetModel
        }
    );
}

/**
 * Edit an existing character reference image with improvement instructions
 */
export async function editReferenceImage(
    sourceImageData: string,
    editInstruction: string,
    styleContext?: StyleContext,
    imageEditModel?: string,
    episodeId?: string,
    options?: {
        preserveStructure?: boolean;
    }
): Promise<ImageGenerationResult> {
    const DEFAULT_EDIT_MODEL = getEffectiveModel("image_edit", "image_edit");
    const targetModel = imageEditModel || DEFAULT_EDIT_MODEL;

    // Sanitize the edit instruction
    const safeInstruction = (await sanitizeGenerationText(editInstruction)) || editInstruction;

    // Optionally add style context to instruction
    let finalPrompt = safeInstruction;

    if (options?.preserveStructure === false) {
        // Flexible edit (allows cropping/zooming/composition change)
        finalPrompt = `${safeInstruction}`;
        if (styleContext) {
            const style = await composeStylePrompt(styleContext);
            finalPrompt += `\n风格要求：${style.positive}`;
        }
    } else {
        // Strict edit (default)
        if (styleContext) {
            const style = await composeStylePrompt(styleContext);
            finalPrompt = `保持原图人物、构图和细节完全不变，仅执行以下修改：${safeInstruction}。
注意：这是对现有图片的局部修改，不要重绘整个图片。
风格上下文：${style.positive}`;
        } else {
            finalPrompt = `保持原图人物、构图和细节完全不变，仅执行以下修改：${safeInstruction}。
注意：这是对现有图片的局部修改，不要重绘整个图片。`;
        }
    }

    console.log(`[editReferenceImage] Editing with instruction: "${finalPrompt}"`);

    return generateImageWithAudit(
        async () => {
            const result = await unifiedAI.models.editImage({
                sourceImage: sourceImageData,
                prompt: finalPrompt,
                modelOverride: targetModel,
                size: "adaptive",
                guidanceScale: 5.5
            });

            return {
                imageData: result.imageData,
                mimeType: result.mimeType,
                prompt: finalPrompt,
            };
        },
        {
            episodeId,
            action: "edit_character_ref",
            model: targetModel,
            additionalMetadata: { editInstruction }
        }
    );
}

export async function generateLocationImage(
    locationName: string,
    description?: string,
    setting?: string,
    mood?: string,
    styleContext?: StyleContext,
    imageGenModel?: string,
    aspectRatio?: string,
    episodeId?: string,
    styleReferenceImages?: string[]
): Promise<ImageGenerationResult> {
    const style = styleContext ? await composeStylePrompt(styleContext) : null;

    // Sanitize inputs in parallel
    const sanitized = await sanitizeTexts([
        { value: locationName, key: "name" },
        { value: description, key: "description" },
        { value: setting, key: "setting" },
        { value: mood, key: "mood" }
    ]);

    const safeName = sanitized.name || locationName;
    const safeDescription = sanitized.description || description;
    const safeSetting = sanitized.setting || setting;
    const safeMood = sanitized.mood || mood;

    // Prepare reference images
    const referenceImages = prepareStyleReferenceImages(styleReferenceImages);
    const hasReferences = referenceImages && referenceImages.length > 0;

    const prompt = buildLocationPrompt(
        safeName,
        safeDescription,
        safeSetting,
        safeMood,
        style,
        hasReferences || false,
        referenceImages?.length || 0
    );

    const targetAspectRatio = aspectRatio || getAIConfig().image_generation.default_aspect_ratio;
    const targetModel = getTargetModel(imageGenModel);

    return generateImageWithAudit(
        async () => {
            const result = await unifiedAI.models.generateImage({
                prompt,
                referenceImages,
                usageContext: "location_reference",
                modelOverride: targetModel,
                aspectRatio: targetAspectRatio
            });

            return {
                imageData: result.imageData,
                mimeType: result.mimeType,
                prompt,
            };
        },
        {
            episodeId,
            action: "generate_location_ref",
            model: targetModel
        }
    );
}

export async function generateSceneImage(
    description: string,
    setting?: string,
    mood?: string,
    styleContext?: StyleContext,
    imageGenModel?: string,
    aspectRatio?: string,
    episodeId?: string,
    styleReferenceImages?: string[]
): Promise<ImageGenerationResult> {
    const style = styleContext ? await composeStylePrompt(styleContext) : null;

    // Sanitize inputs in parallel
    const sanitized = await sanitizeTexts([
        { value: description, key: "description" },
        { value: setting, key: "setting" },
        { value: mood, key: "mood" }
    ]);

    const safeDescription = sanitized.description || description;
    const safeSetting = sanitized.setting || setting;
    const safeMood = sanitized.mood || mood;

    // Prepare reference images
    const referenceImages = prepareStyleReferenceImages(styleReferenceImages);
    const hasReferences = referenceImages && referenceImages.length > 0;

    const prompt = buildScenePrompt(
        safeDescription,
        safeSetting,
        safeMood,
        style,
        hasReferences || false,
        referenceImages?.length || 0,
        aspectRatio // Passed but likely unused by prompt builder except for aspect ratio hints if added
    );

    const targetAspectRatio = aspectRatio || getAIConfig().image_generation.default_aspect_ratio;
    const targetModel = getTargetModel(imageGenModel);

    // This logic was in original file: style append to prompt for final Prompt return,
    // but the `buildScenePrompt` logic already handles style.
    // However, the original code overwrote `finalPrompt` variable differently.
    // The prompt builder includes style instructions. 
    // We'll stick to returning the prompt used for generation.
    const finalPrompt = prompt;

    return generateImageWithAudit(
        async () => {
            const result = await unifiedAI.models.generateImage({
                prompt,
                referenceImages,
                usageContext: "scene_reference",
                modelOverride: targetModel,
                aspectRatio: targetAspectRatio
            });

            return {
                imageData: result.imageData,
                mimeType: result.mimeType,
                prompt: finalPrompt,
            };
        },
        {
            episodeId,
            action: "generate_scene",
            model: targetModel,
            additionalMetadata: {
                setting: setting || "none",
                mood: mood || "none"
            }
        }
    );
}

export async function generatePanelImage(
    action: string,
    emotion: string | null,
    cameraType: string | null,
    cameraAngle: string | null,
    dialogue: string | null,
    characterDescription: string,
    referenceImageData?: string,
    sceneReferenceImageData?: string,
    previousPanelData?: string,
    actionSemantic?: {
        category: string;
        phase: string;
        intensity: string;
        camera: string;
        fx_profile: string;
    } | null,
    styleContext?: StyleContext,
    retryAttempt?: number,
    aspectRatio?: string,
    narration?: string | null,
    globalNegativePrompt?: string | null,
    promptConstraints?: PromptConstraints | null,
    characterConstraints?: CharacterConstraints | null,
    charactersOnScreen?: string[] | null,
    allCharacterRefs?: CharacterReferenceInput[] | null,
    highFidelityOptions?: HighFidelityOptions | null,
    imageGenModel?: string,
    sanitizationConfig?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    },
    episodeId?: string,
    sceneContext?: SceneContext | null,
    itemContexts?: Array<{
        name: string;
        description: string;
        referenceImage?: string; // Base64
    }> | null,
    // Panel-specific cinematic parameters
    panelCinematicParams?: {
        timeOfDay?: string | null;
        focalLength?: string | null;
        depthOfField?: string | null;
    } | null,
    overrides?: {
        prompt?: string;
        referenceImages?: Array<{ data: string; mimeType: string; label: string }>;
    }
): Promise<ImageGenerationResult> {
    const panelCinematicPrompt = await generatePanelCinematicPrompt(panelCinematicParams);

    // Helper to run generation
    const executeGeneration = async (
        currentAction: string,
        currentCharDesc: string,
        currentDialogue: string | null,
        currentNarration: string | null,
        currentGlobalNegativePrompt: string | null,
        currentPromptConstraints: PromptConstraints | null
    ) => {
        let assembled: AssembledPayload;

        if (overrides?.prompt) {
            assembled = {
                prompt: overrides.prompt,
                referenceImages: overrides?.referenceImages || []
            };

            // If prompt is overridden but references are not, re-assemble to get standard references
            if (!overrides.referenceImages) {
                const payloadInput = buildAssemblePayloadInput(
                    currentAction,
                    currentCharDesc,
                    currentDialogue,
                    currentNarration,
                    currentGlobalNegativePrompt,
                    currentPromptConstraints,
                    {
                        emotion,
                        cameraType,
                        cameraAngle,
                        charactersOnScreen,
                        characterConstraints,
                        actionSemantic,
                        styleContext,
                        retryAttempt,
                        referenceImageData,
                        sceneReferenceImageData,
                        previousPanelData,
                        sceneContext,
                        itemContexts,
                        panelCinematicPrompt,
                        allCharacterRefs,
                        imageGenModel
                    }
                );
                const standardMap = await assembleGenerationPayload(payloadInput);
                assembled.referenceImages = standardMap.referenceImages;
            } else {
                assembled.referenceImages = overrides.referenceImages;
            }
        } else {
            const payloadInput = buildAssemblePayloadInput(
                currentAction,
                currentCharDesc,
                currentDialogue,
                currentNarration,
                currentGlobalNegativePrompt,
                currentPromptConstraints,
                {
                    emotion,
                    cameraType,
                    cameraAngle,
                    charactersOnScreen,
                    characterConstraints,
                    actionSemantic,
                    styleContext,
                    retryAttempt,
                    referenceImageData,
                    sceneReferenceImageData,
                    previousPanelData,
                    sceneContext,
                    itemContexts,
                    panelCinematicPrompt,
                    allCharacterRefs,
                    imageGenModel
                }
            );
            assembled = await assembleGenerationPayload(payloadInput);

            // Apply reference override even if prompt is not overridden (unlikely case but possible)
            if (overrides?.referenceImages) {
                assembled.referenceImages = overrides.referenceImages;
            }
        }

        const targetModel = getTargetModelWithHighFidelity(imageGenModel, highFidelityOptions);
        const resolution = highFidelityOptions?.enabled ? highFidelityOptions.resolution : undefined;

        const result = await unifiedAI.models.generateImage({
            prompt: assembled.prompt,
            referenceImages: assembled.referenceImages.length > 0 ? assembled.referenceImages : undefined,
            usageContext: "panel",
            resolution,
            aspectRatio: aspectRatio || getAIConfig().image_generation.default_aspect_ratio,
            modelOverride: targetModel
        });

        return {
            imageData: result.imageData,
            mimeType: result.mimeType,
            prompt: assembled.prompt,
        };
    };

    // Get sanitization configuration
    const sanitizeConfig = await getSanitizationConfig(sanitizationConfig);

    // Pre-sanitize if lazy sanitize is disabled AND sanitization is enabled
    const sanitizedInputs = await preSanitizePanelInputs(
        action,
        characterDescription,
        dialogue,
        narration,
        globalNegativePrompt,
        promptConstraints,
        sanitizeConfig.episodeConfig,
        sanitizeConfig.seriesConfig,
        sanitizeConfig.enableLazySanitize,
        sanitizeConfig.sanitizeEnabled
    );

    const targetModel = getTargetModel(imageGenModel);

    // Generate with retry on sensitive content error
    return generateWithRetry(
        () => executeGeneration(
            sanitizedInputs.action,
            sanitizedInputs.characterDescription,
            sanitizedInputs.dialogue,
            sanitizedInputs.narration,
            sanitizedInputs.globalNegativePrompt,
            sanitizedInputs.promptConstraints
        ),
        async () => {
            const sanitized = await sanitizeInputsForRetry(
                action,
                characterDescription,
                dialogue,
                narration,
                globalNegativePrompt,
                promptConstraints,
                sanitizeConfig.episodeConfig,
                sanitizeConfig.seriesConfig
            );
            return executeGeneration(
                sanitized.action,
                sanitized.characterDescription,
                sanitized.dialogue || null,
                sanitized.narration || null,
                sanitized.globalNegativePrompt || null,
                sanitized.promptConstraints
            );
        },
        {
            enableLazySanitize: sanitizeConfig.enableLazySanitize,
            sanitizeEnabled: sanitizeConfig.sanitizeEnabled,
            episodeId,
            targetModel,
            retryAttempt,
            action: "generate_panel"
        }
    );
}

export async function generateEndFrameImage(
    startFrameData: string,
    action: string,
    cameraMotion: string | null,
    characterDescription: string,
    styleContext?: StyleContext,
    aspectRatio?: string,
    imageGenModel?: string,
    enrichment?: EndFrameEnrichment,
    duration?: number,
    keyframeContext?: KeyframeGenerationContext,
    episodeId?: string
): Promise<ImageGenerationResult> {
    const motionPromptMap = getAIConfig().image_generation.camera_motion;

    const motionHint = cameraMotion ? motionPromptMap[cameraMotion] || cameraMotion : "Subtle natural movement";

    const thresholds = getAIConfig().image_generation.end_frame;
    let changeIntensity = "moderate";
    let changeDescription = "noticeable visual changes";
    if (duration && duration >= thresholds.duration_threshold_significant) {
        changeIntensity = "significant";
        changeDescription = "substantial visual progression showing clear before/after difference";
    } else if (duration && duration >= thresholds.duration_threshold_moderate) {
        changeIntensity = "moderate";
        changeDescription = "clear visual changes in pose, expression, or composition";
    } else if (duration && duration < thresholds.duration_threshold_subtle) {
        changeIntensity = "subtle";
        changeDescription = "subtle but perceptible changes";
    }

    const actionDescription = enrichment?.reasoning || action;
    const safeActionDescription = (await sanitizeGenerationText(actionDescription)) || actionDescription;
    const safeCharacterDescription = (await sanitizeGenerationText(characterDescription)) || characterDescription;

    let semanticHint = "";
    if (enrichment?.actionSemantic) {
        const { intensity, category, phase } = enrichment.actionSemantic;
        semanticHint = `\nAction Semantics: ${category} action at ${intensity} intensity, currently in ${phase} phase.`;
    }

    let keyframePhaseHint = "";
    const keyframeRatio = keyframeContext && typeof keyframeContext.timeRatio === "number"
        ? keyframeContext.timeRatio
        : null;
    if (keyframeRatio !== null) {
        const ratio = keyframeRatio;
        if (ratio < 0.3) {
            keyframePhaseHint = "\nKeyframe Position: EARLY - Show the beginning/buildup of the motion sequence.";
        } else if (ratio < 0.7) {
            keyframePhaseHint = "\nKeyframe Position: MIDDLE - Show peak intensity/action climax.";
        } else {
            keyframePhaseHint = "\nKeyframe Position: LATE - Show completion/resolution of the action.";
        }
    }

    let stagingHint = "";
    if (enrichment?.staging) {
        const { foreground, midground, background } = enrichment.staging;
        const parts = [];
        if (foreground) parts.push(`Foreground: ${foreground}`);
        if (midground) parts.push(`Midground: ${midground}`);
        if (background) parts.push(`Background: ${background}`);
        if (parts.length > 0) {
            stagingHint = `\nScene Layers: ${parts.join("; ")}`;
        }
    }

    let lightingHint = "";
    if (enrichment?.lighting) {
        const { time, tone, key, fill, rim } = enrichment.lighting;
        const parts = [];
        if (time) parts.push(`Time: ${time}`);
        if (tone) parts.push(`Tone: ${tone}`);
        if (key) parts.push(`Key: ${key}`);
        if (fill) parts.push(`Fill: ${fill}`);
        if (rim) parts.push(`Rim: ${rim}`);
        if (parts.length > 0) {
            lightingHint = `\nLighting/Time: ${parts.join("; ")}`;
        }
    }

    const changeRequirement = cameraMotion === "static"
        ? `Keep the same composition but introduce ${changeDescription} that match the time position.`
        : `Introduce ${changeDescription} that reflect the camera movement and action progression for this time position. The frame must be visually distinct from the start frame.`;

    const style = styleContext ? await composeStylePrompt(styleContext) : null;
    const isEndFrame = keyframeRatio !== null ? keyframeRatio >= 0.999 : true;
    const keyframeKind = isEndFrame ? "END FRAME" : "KEYFRAME";
    const timePosition = keyframeRatio !== null
        ? `${Math.round(keyframeRatio * 100)}%${typeof keyframeContext?.timeSec === "number" ? ` (${keyframeContext.timeSec}s)` : ""}${typeof duration === "number" ? ` of ${duration}s` : ""}`
        : null;
    const completionRequirement = isEndFrame
        ? "Show the state AFTER the action/camera movement is complete."
        : "Show the state at this time position within the action/camera movement (not necessarily complete).";

    let prompt = `Generate the ${keyframeKind} for video motion interpolation.

Reference: Start Frame (provided image)
Action Context: ${safeActionDescription}
Camera Movement: ${motionHint}
Change Intensity: ${changeIntensity.toUpperCase()}
${timePosition ? `Time Position: ${timePosition}` : ""}${semanticHint}${keyframePhaseHint}${stagingHint}${lightingHint}

Character: ${safeCharacterDescription}

Key Requirements:
1. Match the Start Frame's art style and character appearance precisely
2. ${completionRequirement}
3. ${changeRequirement}
4. The visual difference must be clear enough for smooth video interpolation
5. Maintain high consistency while ensuring distinct visual progression
6. ${getStrictNegativePrompt()}
7. ${getStrictNoTextInstruction()}`;

    if (style) {
        prompt += `\n\nStyle: ${style.positive}.\nAvoid: ${style.negative}.`;
    }

    const images = [{ data: startFrameData, mimeType: "image/png", label: "start_frame" }];

    const aspect = aspectRatio || getAIConfig().image_generation.default_aspect_ratio;

    const targetModel = getTargetModel(imageGenModel);
    const startTime = Date.now();

    const result = await unifiedAI.models.generateImage({
        prompt,
        referenceImages: images,
        usageContext: "end_frame",
        modelOverride: targetModel,
        aspectRatio: aspect
    });

    const res = {
        imageData: result.imageData,
        mimeType: result.mimeType,
        prompt,
    };
    await logImageAudit(episodeId, "generate_end_frame", prompt, "Image generated", { model: targetModel, durationMs: Date.now() - startTime });
    return res;
}

export async function generateItemImage(
    itemName: string,
    description: string,
    category: string,
    styleContext: StyleContext,
    imageGenModel?: string,
    episodeId?: string,
    options?: ItemGenerationOptions,
    styleReferenceImages?: string[]
): Promise<ImageGenerationResult> {
    const style = await composeStylePrompt(styleContext);
    const safeDescription = (await sanitizeGenerationText(description)) || description;

    // Prepare reference images
    const referenceImages = prepareStyleReferenceImages(styleReferenceImages);
    const hasReferences = referenceImages && referenceImages.length > 0;

    // Build prompt based on type and reference presence
    const isReferenceSheet = options?.asReferenceSheet;

    const prompt = buildItemPrompt(
        itemName,
        safeDescription,
        category,
        style,
        hasReferences || false,
        referenceImages?.length || 0,
        !!isReferenceSheet
    );

    const targetModel = getTargetModel(imageGenModel);
    const aspectRatio = isReferenceSheet
        ? getAIConfig().image_generation.reference_sheet_aspect_ratio
        : undefined;

    return generateImageWithAudit(
        async () => {
            const result = await unifiedAI.models.generateImage({
                prompt,
                referenceImages,
                modelOverride: targetModel,
                aspectRatio
            });

            return {
                imageData: result.imageData,
                mimeType: result.mimeType,
                prompt,
            };
        },
        {
            episodeId,
            action: "generate_reference_item",
            model: targetModel,
            additionalMetadata: { isReferenceSheet }
        }
    );
}
