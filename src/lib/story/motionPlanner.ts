/**
 * Motion Planner - PRD 0.8 ShotSpec Generator
 *
 * Automatically generates ShotSpec from Panel data.
 * Infers motion, camera movements, and prompts from static images and metadata.
 */

import { buildContentArray } from '../ai/config';
import { unifiedAI as genAI, type AICallContext } from '../ai/unifiedClient';
import { getEffectiveModel, getModelOrDefault } from "@/lib/config/server";
import { resolveModelProvider } from "@/lib/ai/modelRegistry";
import type { ConfigSource } from '@/lib/cli/utils/aiRequestLogger';
import { VideoShotSpec, createDefaultVideoShotSpec, VideoModelParameters } from '@/types/shotSpec';
import { generateVideoPrompt } from '@/lib/video/promptGenerationService';
import { sanitizeGenerationText } from '@/lib/ai/generationSanitizer';
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from '@/types/episode';
import { getVideoModelCapabilities, snapDuration } from '@/lib/modelCapabilities';
import { parsePanelKeyframes } from '@/lib/panels/keyframes';
import { formatShotTimeline } from '@/lib/video/shotTimelineFormatter';
import { parseAIResponse } from '@/lib/ai/aiResponseParser';
import type {
    OmniReferenceAudioClip,
    OmniReferenceImage,
    OmniReferenceVideoClip,
} from '@/lib/video/reference/mediaReferences';

// =============================================================================
// Types
// =============================================================================

/**
 * Motion inference result
 */
export interface MotionInference {
    /** Derived motion description */
    motionPrompt: string;
    /** Suggested camera motion */
    cameraMotion: 'zoom_in' | 'zoom_out' | 'pan_left' | 'pan_right' | 'shake' | 'static';
    /** Motion intensity 1-10 */
    motionLevel: number;
    /** Suggested negative prompt */
    negativePrompt: string;
}

/**
 * Options for ShotSpec generation
 */
export interface ShotSpecOptions {
    /** Override default model */
    model?: string;
    /** Override duration */
    duration?: number;
    /** End image URL for keyframe constraint */
    endImageUrl?: string;
    /** Skip AI inference, use defaults */
    skipInference?: boolean;
}

/**
 * Minimal panel input for ShotSpec generation
 * This allows using either Prisma Panel or TypeScript Panel types
 */
export interface PanelInput {
    id: string;
    action: string;
    imageUrl?: string | null;
    endImageUrl?: string | null;
    emotion?: string | null;
    cameraType?: string | null;
    cameraMotion?: string | null;
    rhythmTag?: string | null;
    videoDuration?: number | null;
    videoModel?: string | null;
    negativePrompt?: string | null;
    enableModelAudio?: boolean;
    visualEnrichment?: Record<string, unknown> | null;
    // Character consistency for chain generation
    charactersOnScreen?: string | null;
    characterConstraints?: string | null;
    characterReferenceUrl?: string | null;
    // Scene consistency for chain generation
    sceneDescription?: string | null;
    // Previous shot context for narrative flow
    previousShotContext?: string | null;
    // Style configuration from Series/Episode
    styleConfig?: {
        colorContext?: string | null;
        lightingContext?: string | null;
        textureContext?: string | null;
        cameraContext?: string | null;
        globalTone?: string | null;
    };
    // Aspect ratio for composition hints
    aspectRatio?: string | null;
    // Additional style details
    styleDetail?: string | null;
    // Global negative prompt from Episode/Series
    globalNegativePrompt?: string | null;
    // Sora generation style override (from Episode/Series)
    soraGenerationStyle?: string | null;
    // Panel-specific cinematic parameters (shot-level control)
    timeOfDay?: string | null;
    focalLength?: string | null;
    depthOfField?: string | null;
    // Shot Timeline (formatted string from ShotTimelinePlan)
    shotTimeline?: string | null;
    // Representation type from Episode (for vendor-specific parameters)
    representationType?: string | null;
    // Optional prebuilt prompt (e.g., online OmniRef)
    prebuiltVideoPrompt?: string | null;
    // For logging/audit visibility of prompt source
    promptStrategy?: string | null;
    strategyFallbackReasons?: string[] | null;
    // Optional prebuilt multimodal references (for OmniRef and model-capability-based mapping)
    prebuiltImageReferences?: OmniReferenceImage[] | null;
    prebuiltVideoReferences?: OmniReferenceVideoClip[] | null;
    prebuiltAudioReferences?: OmniReferenceAudioClip[] | null;
}

function mergeNegativePrompts(...prompts: (string | null | undefined)[]): string {
    const values = prompts
        .filter((prompt): prompt is string => typeof prompt === "string" && prompt.trim().length > 0)
        .flatMap((prompt) => prompt.split(","))
        .map((part) => part.trim())
        .filter(Boolean);
    return [...new Set(values)].join(", ");
}

// =============================================================================
// Camera Motion Mapping
// =============================================================================

/**
 * Map camera type (景别) to suggested camera motion
 */
const CAMERA_TYPE_MOTION_MAP: Record<string, MotionInference['cameraMotion']> = {
    'extreme-close-up': 'static',
    'close-up': 'zoom_out',
    'medium-close-up': 'zoom_in',
    'medium': 'static',
    'medium-wide': 'pan_right',
    'wide': 'pan_left',
    'extreme-wide': 'zoom_out',
};

/**
 * Map emotion to motion intensity
 */
const EMOTION_INTENSITY_MAP: Record<string, number> = {
    'calm': 3,
    'happy': 5,
    'sad': 4,
    'angry': 7,
    'fear': 8,
    'surprise': 6,
    'neutral': 4,
    'excited': 8,
    'tense': 7,
    'dramatic': 9,
};

/**
 * Map rhythm tag to duration modifier
 */
const RHYTHM_DURATION_MAP: Record<string, number> = {
    'slow': 7,
    'normal': 5,
    'fast': 3,
    'dramatic': 6,
    'pause': 8,
};

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Validator for MotionInference objects
 */
function isValidMotionInference(parsed: unknown): parsed is MotionInference {
    return (
        typeof parsed === 'object' &&
        parsed !== null &&
        'motionPrompt' in parsed &&
        typeof (parsed as MotionInference).motionPrompt === 'string' &&
        'cameraMotion' in parsed &&
        typeof (parsed as MotionInference).cameraMotion === 'string' &&
        'motionLevel' in parsed &&
        typeof (parsed as MotionInference).motionLevel === 'number' &&
        'negativePrompt' in parsed &&
        typeof (parsed as MotionInference).negativePrompt === 'string'
    );
}

/**
 * Create default MotionInference result
 */
function createDefaultMotionInference(
    action: string,
    emotion?: string | null
): MotionInference {
    return {
        motionLevel: 5,
        cameraMotion: 'static',
        motionPrompt: buildMotionPrompt(action, emotion),
        negativePrompt: '',
    };
}

/**
 * Validate and normalize MotionInference values
 */
function normalizeMotionInference(
    result: MotionInference,
    action: string,
    emotion?: string | null
): MotionInference {
    // Clamp motionLevel to valid range
    result.motionLevel = Math.max(1, Math.min(10, result.motionLevel || 5));

    // Validate cameraMotion
    const validCameraMotions = ['zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'shake', 'static'] as const;
    if (!validCameraMotions.includes(result.cameraMotion as typeof validCameraMotions[number])) {
        result.cameraMotion = 'static';
    }

    // Ensure motionPrompt exists
    if (!result.motionPrompt) {
        result.motionPrompt = buildMotionPrompt(action, emotion);
    }

    return result;
}

/**
 * Log detailed error information when JSON parsing/validation fails
 */
function logParseError(
    text: string,
    parseError: Error | null,
    parsedJson: unknown | null
): void {
    const textPreview = text.length > 500
        ? `${text.substring(0, 500)}... [truncated, total length: ${text.length}]`
        : text;

    if (parseError) {
        console.warn(
            `[MotionPlanner] Failed to parse JSON response, using defaults.\n` +
            `Parse error: ${parseError.message}\n` +
            `Response text (first 500 chars): ${textPreview}\n` +
            `Response length: ${text.length} characters`
        );
    } else if (parsedJson && !isValidMotionInference(parsedJson)) {
        console.warn(
            `[MotionPlanner] JSON response did not pass validation, using defaults.\n` +
            `Parsed value type: ${typeof parsedJson}\n` +
            `Response text (first 500 chars): ${textPreview}\n` +
            `Response length: ${text.length} characters`
        );
    } else {
        console.warn(
            `[MotionPlanner] Failed to parse/validate JSON response, using defaults.\n` +
            `Response text (first 500 chars): ${textPreview}\n` +
            `Response length: ${text.length} characters`
        );
    }
}

/**
 * Attempt to parse JSON and capture error details
 */
function attemptJsonParse(text: string): { error: Error | null; parsed: unknown | null } {
    try {
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        const jsonText = jsonMatch ? jsonMatch[0] : text;
        const parsed = JSON.parse(jsonText);
        return { error: null, parsed };
    } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        return { error: err, parsed: null };
    }
}

// =============================================================================
// Core Functions
// =============================================================================

/**
 * Infer motion from panel action using AI
 */
export async function inferMotionFromAction(
    action: string,
    emotion?: string | null,
    cameraType?: string | null
): Promise<MotionInference> {
    const prompt = `你是一个专业的动态漫画导演。根据以下静态分镜信息，推断适合的动态效果。

动作描述：${action}
情绪：${emotion || '未知'}
景别：${cameraType || '中景'}

请以 JSON 格式输出：
{
  "motionPrompt": "扩展后的动态描述（加入细节如：眨眼、呼吸、光影变化、发丝飘动等）",
  "cameraMotion": "运镜类型（zoom_in/zoom_out/pan_left/pan_right/shake/static）",
  "motionLevel": 1-10的运动强度,
  "negativePrompt": "需要避免的画面问题"
}

要求：
1. motionPrompt 应该比原动作更具体，加入微表情和环境细节
2. 运镜选择要符合画面构图和情绪
3. motionLevel 根据动作激烈程度调整
4. negativePrompt 避免常见AI视频问题（如变形、模糊、水印）`;

    try {
        const contents = buildContentArray(prompt);
        // Resolve model alias to full model ID
        const modelAlias = getEffectiveModel("action_analysis");
        const { realModelId } = resolveModelProvider(modelAlias);

        // Prepare AI call context for verbose logging
        const context: AICallContext = {
            caller: 'MotionPlanner.inferMotionFromAction',
            configSource: {
                modelConfig: `config/models.yaml -> action_analysis (${modelAlias})`,
            },
        };

        const response = await genAI.models.generateContent({
            model: realModelId,
            contents,
            config: {
                responseMimeType: 'application/json',
            },
        }, context);

        const text = response.text?.trim() || '';
        if (!text) {
            console.warn('[MotionPlanner] Empty response from AI, using defaults');
            return createDefaultMotionInference(action, emotion);
        }

        const defaultResult = createDefaultMotionInference(action, emotion);

        // Attempt to parse JSON to capture error details
        const { error: parseError, parsed: parsedJson } = attemptJsonParse(text);

        // Use parseAIResponse with validator
        const result = parseAIResponse<MotionInference>(text, defaultResult, isValidMotionInference);

        // If parsing or validation failed, log detailed error information
        if (result === defaultResult && text.trim() !== '') {
            logParseError(text, parseError, parsedJson);
        }

        // Validate and normalize values
        return normalizeMotionInference(result, action, emotion);
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        const errorStack = error instanceof Error ? error.stack : undefined;
        console.error(`[MotionPlanner] AI inference failed: ${errorMessage}`, errorStack ? `\nStack: ${errorStack}` : '');
    }

    // Fallback to rule-based inference
    return inferMotionFromRules(action, emotion, cameraType);
}

/**
 * Rule-based motion inference (fallback)
 */
export function inferMotionFromRules(
    action: string,
    emotion?: string | null,
    cameraType?: string | null
): MotionInference {
    // Determine camera motion from camera type
    const cameraMotion = cameraType
        ? CAMERA_TYPE_MOTION_MAP[cameraType] || 'static'
        : 'static';

    // Determine motion level from emotion
    const motionLevel = emotion
        ? EMOTION_INTENSITY_MAP[emotion.toLowerCase()] || 5
        : 5;

    // Build enhanced motion prompt
    const motionPrompt = buildMotionPrompt(action, emotion);

    return {
        motionPrompt,
        cameraMotion,
        motionLevel,
        negativePrompt: 'distorted, blurry, watermark, text overlay, low quality, jittery',
    };
}

/**
 * Build enhanced motion prompt from action
 */
function buildMotionPrompt(action: string, emotion?: string | null): string {
    const emotionDetail = emotion
        ? getEmotionDetail(emotion)
        : '';

    // Add subtle motion keywords
    const motionEnhancements = [
        'subtle breathing motion',
        'natural micro-expressions',
        'gentle light variation',
    ].join(', ');

    return `${action}. ${emotionDetail} ${motionEnhancements}`.trim();
}

/**
 * Get emotion-specific motion details
 */
function getEmotionDetail(emotion: string): string {
    const details: Record<string, string> = {
        'calm': 'Slow, peaceful breathing. Soft gaze.',
        'happy': 'Slight smile curve. Bright eyes.',
        'sad': 'Downcast eyes. Subtle trembling. Single tear forming.',
        'angry': 'Clenched jaw. Intense stare. Veins visible.',
        'fear': 'Wide eyes. Shallow rapid breathing. Trembling.',
        'surprise': 'Eyes widening. Eyebrows raised.',
        'tense': 'Muscles tight. Alert posture. Quick glances.',
    };
    return details[emotion.toLowerCase()] || '';
}

// =============================================================================
// ShotSpec Generation
// =============================================================================

/**
 * Generate ShotSpec from Panel
 */
export async function generateShotSpecFromPanel(
    panel: PanelInput,
    options: ShotSpecOptions = {},
    sanitizationConfig?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    }
): Promise<VideoShotSpec> {
    const modelName = getModelOrDefault(options.model || panel.videoModel, "video_generation") as VideoModelParameters['model'];
    const modelCaps = getVideoModelCapabilities(modelName);
    // Get start image
    const startImage = panel.imageUrl;
    console.log(`[MotionPlanner] Start image for panel ${panel.id}: ${startImage?.substring(0, 100) || 'null'}`);
    // if (!startImage) {
    //    throw new Error('Panel has no image for ShotSpec generation');
    // }

    // Determine duration from panel settings or rhythm
    const requestedDuration = panel.videoDuration
        ?? (panel.rhythmTag ? RHYTHM_DURATION_MAP[panel.rhythmTag] : undefined)
        ?? options.duration
        ?? 5;
    const baseDuration = snapDuration(modelName, requestedDuration);

    // Get effective sanitization config
    const episodeConfig = sanitizationConfig?.episode;
    const seriesConfig = sanitizationConfig?.series;
    const { getEffectiveSanitizationConfig } = await import("@/lib/ai/contentSanitizer");
    const effectiveSanitizeConfig = getEffectiveSanitizationConfig(episodeConfig, seriesConfig);
    const { enableLazySanitize, enabled: sanitizeEnabled } = effectiveSanitizeConfig;

    // Pre-sanitize inputs if lazy sanitize is disabled AND sanitization is enabled
    let currentAction = panel.action;
    let currentNegativePrompt = panel.negativePrompt || null;
    let currentCharactersOnScreen = panel.charactersOnScreen || null;
    let currentSceneDescription = panel.sceneDescription || null;

    if (!enableLazySanitize && sanitizeEnabled) {
        console.log("[MotionPlanner] Pre-sanitizing inputs (enableLazySanitize = false)");
        [currentAction, currentNegativePrompt, currentCharactersOnScreen, currentSceneDescription] = await Promise.all([
            (await sanitizeGenerationText(panel.action, episodeConfig, seriesConfig)) || panel.action,
            panel.negativePrompt ? ((await sanitizeGenerationText(panel.negativePrompt, episodeConfig, seriesConfig)) || panel.negativePrompt) : null,
            panel.charactersOnScreen ? ((await sanitizeGenerationText(panel.charactersOnScreen, episodeConfig, seriesConfig)) || panel.charactersOnScreen) : null,
            panel.sceneDescription ? ((await sanitizeGenerationText(panel.sceneDescription, episodeConfig, seriesConfig)) || panel.sceneDescription) : null,
        ]);
    }

    // Helper to infer motion with error handling
    const inferMotionWithRetry = async (action: string): Promise<MotionInference> => {
        try {
            if (options.skipInference) {
                return inferMotionFromRules(action, panel.emotion, panel.cameraType);
            } else {
                return await inferMotionFromAction(action, panel.emotion, panel.cameraType);
            }
        } catch (error) {
            const err = error as Error;
            // Check for sensitive content error - sanitize and retry (only if sanitization is enabled)
            if (err.message?.includes("SensitiveContent") || err.message?.includes("sensitive information") || err.message?.includes("400")) {
                if (!sanitizeEnabled) {
                    console.warn("[MotionPlanner] Sensitive content in motion inference but sanitization is disabled, cannot retry");
                    throw error;
                }
                console.warn("[MotionPlanner] Sensitive content in motion inference. Sanitizing and retrying...");
                const sanitizedAction = (await sanitizeGenerationText(action, episodeConfig, seriesConfig)) || action;
                if (options.skipInference) {
                    return inferMotionFromRules(sanitizedAction, panel.emotion, panel.cameraType);
                } else {
                    return await inferMotionFromAction(sanitizedAction, panel.emotion, panel.cameraType);
                }
            }
            throw error;
        }
    };

    // Infer motion if not skipping (use pre-sanitized action if available)
    let motionInference: MotionInference;
    try {
        motionInference = await inferMotionWithRetry(currentAction);
    } catch (error) {
        console.error("[MotionPlanner] Motion inference failed:", error);
        throw error;
    }

    // Use panel's cameraMotion if set, otherwise use inferred
    const cameraMotion = (panel.cameraMotion as VideoModelParameters['cameraMotion'])
        || motionInference.cameraMotion;

    // Build parameters
    const parameters: VideoModelParameters = {
        model: modelName,
        duration: baseDuration,
        fps: 24,
        motionLevel: motionInference.motionLevel,
        cameraMotion,
        aspectRatio: panel.aspectRatio as VideoModelParameters['aspectRatio'],
    };

    let finalPrompt: string;
    let finalNegativePrompt: string;
    let systemPrompt: string | undefined;
    let promptStrategy = panel.promptStrategy || "prebuilt";

    if (panel.prebuiltVideoPrompt && panel.prebuiltVideoPrompt.trim().length > 0) {
        finalPrompt = panel.prebuiltVideoPrompt.trim();
        finalNegativePrompt = mergeNegativePrompts(
            panel.negativePrompt,
            currentNegativePrompt,
            panel.globalNegativePrompt
        );
        console.log(`[MotionPlanner] Using prebuilt video prompt strategy: ${promptStrategy}`);
        if (panel.strategyFallbackReasons && panel.strategyFallbackReasons.length > 0) {
            console.warn("[MotionPlanner] Strategy fallback reasons:", panel.strategyFallbackReasons);
        }
    } else {
        // Build enhanced prompt using the unified service
        // This handles model-specific strategies (Sora template vs Standard template) automatically
        const promptResult = await generateVideoPrompt({
            model: modelName,
            skipInference: options.skipInference,

            // Context parameters
            action: motionInference.motionPrompt || currentAction,
            cameraMotion: cameraMotion, // Use the resolved cameraMotion
            cameraType: panel.cameraType,
            emotion: panel.emotion,
            rhythmTag: panel.rhythmTag,
            duration: panel.videoDuration || undefined,
            enrichmentContext: panel.visualEnrichment || null,
            characterContext: currentCharactersOnScreen,
            settingContext: currentSceneDescription,
            previousShotContext: panel.previousShotContext,
            negativePrompt: currentNegativePrompt,
            globalNegativePrompt: panel.globalNegativePrompt,
            styleConfig: panel.styleConfig,
            aspectRatio: panel.aspectRatio,
            styleDetail: panel.styleDetail,

            // Cinematic parameters
            timeOfDay: panel.timeOfDay,
            focalLength: panel.focalLength,
            depthOfField: panel.depthOfField,

            // Sora generation style (for Sora models only)
            targetStyle: panel.soraGenerationStyle as 'PRODUCT_MACRO' | 'ABSTRACT_DYNAMIC' | 'NARRATIVE_CINEMA' | 'VINTAGE_REALISM' | 'WORLD_ENVIRONMENT' | null | undefined,

            // Shot Timeline (formatted string, if available)
            shotTimeline: panel.shotTimeline || null
        });

        finalPrompt = promptResult.prompt;
        finalNegativePrompt = promptResult.negativePrompt; // Service handles merging strategies
        systemPrompt = promptResult.systemPrompt;
        promptStrategy = promptResult.usedStrategy;
    }

    console.log(`[MotionPlanner] Generated prompt using strategy: ${promptStrategy}`);

    // Final sanitize before creating spec (these are the final prompts sent to video API)
    // Only sanitize if enabled and they're long enough to warrant it (handled by contentSanitizer)
    const sanitizedFinalPrompt = sanitizeEnabled
        ? ((await sanitizeGenerationText(finalPrompt, episodeConfig, seriesConfig)) || finalPrompt)
        : finalPrompt;
    const sanitizedFinalNegativePrompt = sanitizeEnabled
        ? ((await sanitizeGenerationText(finalNegativePrompt, episodeConfig, seriesConfig)) || finalNegativePrompt)
        : finalNegativePrompt;

    // Create ShotSpec
    const spec = createDefaultVideoShotSpec(panel.id, startImage, sanitizedFinalPrompt, parameters);

    // Pass audio generation flag to vendor params
    if (panel.enableModelAudio && modelCaps.supportsAudio) {
        spec.vendorParams = {
            ...spec.vendorParams,
            style_preset: 'with_audio',
        };
    }

    // Store systemPrompt in vendorParams for dryrun display (temporary storage)
    if (systemPrompt) {
        spec.vendorParams = {
            ...spec.vendorParams,
            _systemPrompt: systemPrompt,
        };
    }

    // Add end image if provided (for keyframe constraint)
    if (modelCaps.supportsEndFrame && (options.endImageUrl || panel.endImageUrl)) {
        spec.inputs.endImage = options.endImageUrl || panel.endImageUrl || undefined;
    }

    // Set negative prompt
    spec.inputs.negativePrompt = sanitizedFinalNegativePrompt;

    // Set character reference URL
    if (panel.characterReferenceUrl) {
        spec.inputs.characterReferenceUrl = panel.characterReferenceUrl;
    }

    if (panel.prebuiltImageReferences && panel.prebuiltImageReferences.length > 0) {
        spec.inputs.referenceImages = panel.prebuiltImageReferences.map((ref) => ref.url);
    }

    if (panel.prebuiltVideoReferences && panel.prebuiltVideoReferences.length > 0) {
        spec.inputs.referenceVideoClips = panel.prebuiltVideoReferences.map((ref) => ref.url);
    }

    if (panel.prebuiltAudioReferences && panel.prebuiltAudioReferences.length > 0) {
        spec.inputs.referenceAudioClips = panel.prebuiltAudioReferences.map((ref) => ref.url);
    }

    // Set aspect ratio if available (crucial for accurate generation)
    if (panel.aspectRatio) {
        spec.inputs.aspectRatio = panel.aspectRatio;
    }

    if (
        (panel.prebuiltImageReferences && panel.prebuiltImageReferences.length > 0)
        || (panel.prebuiltVideoReferences && panel.prebuiltVideoReferences.length > 0)
        || (panel.prebuiltAudioReferences && panel.prebuiltAudioReferences.length > 0)
    ) {
        spec.vendorParams = {
            ...spec.vendorParams,
            _omniRefReferences: {
                images: panel.prebuiltImageReferences ?? [],
                videoClips: panel.prebuiltVideoReferences ?? [],
                audioClips: panel.prebuiltAudioReferences ?? [],
            },
            _promptStrategy: panel.promptStrategy || null,
            _strategyFallbackReasons: panel.strategyFallbackReasons ?? [],
        };
    }

    // Map representationType to vendor-specific style parameter (for Yunwu API)
    if (panel.representationType) {
        // Map representationType to Yunwu API style parameter
        // Currently only 'anime' is explicitly supported by Yunwu API
        if (panel.representationType === 'anime') {
            spec.vendorParams = {
                ...spec.vendorParams,
                style: 'anime',
            };
        }
        // Other representationTypes (comic, live_action, illustration, three_d)
        // may not need style parameter or need different handling
    }

    return spec;
}

/**
 * Generate ShotSpecs for all panels in a episode
 */
export async function generateShotSpecsForEpisode(
    panels: PanelInput[],
    options: ShotSpecOptions = {},
    sanitizationConfig?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    }
): Promise<VideoShotSpec[]> {
    const specs: VideoShotSpec[] = [];

    let previousPanel: PanelInput | null = null;

    for (let i = 0; i < panels.length; i++) {
        const panel = panels[i];

        // Inject previous shot context if available
        if (previousPanel) {
            panel.previousShotContext = `[Previous Action]: ${previousPanel.action}. [Setting]: ${previousPanel.sceneDescription || 'Same location'}`;
        }

        const spec = await generateShotSpecFromPanel(panel, {
            ...options,
            endImageUrl: options.endImageUrl,
        }, sanitizationConfig);

        specs.push(spec);
        previousPanel = panel;
    }

    return specs;
}
