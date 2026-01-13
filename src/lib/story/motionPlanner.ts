/**
 * Motion Planner - PRD 0.8 ShotSpec Generator
 *
 * Automatically generates ShotSpec from Panel data.
 * Infers motion, camera movements, and prompts from static images and metadata.
 */

import { genAI, buildContentArray } from '../geminiConfig';
import { getEffectiveModel } from "@/lib/config/server";
import { resolveModelProvider } from "@/lib/ai/modelRegistry";
import {
    VideoShotSpec,
    createDefaultVideoShotSpec,
    VideoModelParameters,
} from '@/types/shotSpec';
import { buildVideoPrompt } from '@/lib/video/videoPromptBuilder';
import { generateSoraPromptWithAI } from '@/lib/video/aiSoraPrompt';
import { generateStandardVideoPromptWithAI } from '@/lib/video/aiStandardPrompt';
import { sanitizeGenerationText } from '@/lib/ai/generationSanitizer';
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from '@/types/episode';
import { getVideoModelCapabilities, snapDuration } from '@/lib/modelCapabilities';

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
    // Panel-specific cinematic parameters (shot-level control)
    timeOfDay?: string | null;
    focalLength?: string | null;
    depthOfField?: string | null;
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
        const modelAlias = getEffectiveModel("action_analysis", "text");
        const { realModelId } = resolveModelProvider(modelAlias);
        const response = await genAI.models.generateContent({
            model: realModelId,
            contents,
            config: {
                responseMimeType: 'application/json',
            },
        });

        const text = response.text?.trim() || '';
        if (text) {
            let result: MotionInference;
            try {
                // Try to extract JSON from text (in case there's extra text before/after)
                const jsonMatch = text.match(/\{[\s\S]*\}/);
                const jsonText = jsonMatch ? jsonMatch[0] : text;
                result = JSON.parse(jsonText) as MotionInference;
            } catch (_parseError) {
                console.warn(`[MotionPlanner] Failed to parse JSON response, using defaults. Text: ${text.substring(0, 200)}...`);
                // Return default values if JSON parsing fails
                return {
                    motionLevel: 5,
                    cameraMotion: 'static',
                    motionPrompt: buildMotionPrompt(action, emotion),
                    negativePrompt: '',
                };
            }

            // Validate and clamp values
            result.motionLevel = Math.max(1, Math.min(10, result.motionLevel || 5));
            if (!['zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'shake', 'static'].includes(result.cameraMotion)) {
                result.cameraMotion = 'static';
            }
            // Ensure motionPrompt exists
            if (!result.motionPrompt) {
                result.motionPrompt = buildMotionPrompt(action, emotion);
            }

            return result;
        }
    } catch (error) {
        console.error('[MotionPlanner] AI inference failed:', error);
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
    const modelName = (options.model || panel.videoModel || 'volcengine-seedance') as VideoModelParameters['model'];
    const modelCaps = getVideoModelCapabilities(modelName);
    // Get start image
    const startImage = panel.imageUrl;
    if (!startImage) {
        throw new Error('Panel has no image for ShotSpec generation');
    }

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
    const { enableLazySanitize } = getEffectiveSanitizationConfig(episodeConfig, seriesConfig);

    // Pre-sanitize inputs if lazy sanitize is disabled
    let currentAction = panel.action;
    let currentNegativePrompt = panel.negativePrompt || null;
    let currentCharactersOnScreen = panel.charactersOnScreen || null;
    let currentSceneDescription = panel.sceneDescription || null;

    if (!enableLazySanitize) {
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
            // Check for sensitive content error - sanitize and retry
            if (err.message?.includes("SensitiveContent") || err.message?.includes("sensitive information") || err.message?.includes("400")) {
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

    // Build enhanced prompt for Sora/GPTProto models
    // These models benefit from more explicit motion and camera descriptions
    // const isSoraModel = modelName.includes('sora') || modelName.includes('gptproto');
    // Use explicit model family check
    const isSoraModel = ['sora2', 'sora2-pro'].includes(modelCaps.modelFamily);

    let finalPrompt = motionInference.motionPrompt;
    let finalNegativePrompt = currentNegativePrompt || motionInference.negativePrompt;
    let useFallback = false;

    if (isSoraModel && !options.skipInference) {
        // Use AI to generate optimized Sora prompt
        try {
            // Merge global negative prompt with panel-specific negative prompt
            const mergedNegativePrompt = [
                panel.globalNegativePrompt,
                currentNegativePrompt // This is the pre-sanitized panel.negativePrompt
            ].filter(Boolean).join(', ') || null;

            const aiResult = await generateSoraPromptWithAI({
                action: panel.action, // Use original action for AI, it will be sanitized if needed
                cameraMotion: cameraMotion, // Use the resolved cameraMotion
                cameraType: panel.cameraType,
                emotion: panel.emotion,
                rhythmTag: panel.rhythmTag,
                duration: panel.videoDuration || undefined, // Use original videoDuration for AI
                enrichmentContext: panel.visualEnrichment || null,
                characterContext: currentCharactersOnScreen,
                settingContext: currentSceneDescription,
                previousShotContext: panel.previousShotContext,
                negativePrompt: mergedNegativePrompt,
                styleConfig: panel.styleConfig,
                aspectRatio: panel.aspectRatio,
                styleDetail: panel.styleDetail,
                // Panel cinematic params
                timeOfDay: panel.timeOfDay,
                focalLength: panel.focalLength,
                depthOfField: panel.depthOfField,
            });

            finalPrompt = aiResult.prompt;
            finalNegativePrompt = aiResult.negativePrompt;

            console.log('[MotionPlanner] Sora AI prompt:', finalPrompt.substring(0, 100));
        } catch (error) {
            const err = error as Error;
            // Check for sensitive content error - sanitize and retry
            if (err.message?.includes("SensitiveContent") || err.message?.includes("sensitive information") || err.message?.includes("400")) {
                console.warn("[MotionPlanner] Sensitive content in Sora prompt generation. Sanitizing and retrying...");
                try {
                    const retrySanitizedAction = (await sanitizeGenerationText(currentAction, episodeConfig, seriesConfig)) || currentAction;
                    const aiResult = await generateSoraPromptWithAI({
                        action: panel.action,
                        cameraMotion: cameraMotion,
                        cameraType: panel.cameraType,
                        emotion: panel.emotion,
                        rhythmTag: panel.rhythmTag,
                        duration: panel.videoDuration || undefined,
                        enrichmentContext: panel.visualEnrichment || null,
                        characterContext: currentCharactersOnScreen,
                        settingContext: currentSceneDescription,
                        previousShotContext: panel.previousShotContext,
                        negativePrompt: currentNegativePrompt,
                        styleConfig: panel.styleConfig,
                        aspectRatio: panel.aspectRatio,
                        styleDetail: panel.styleDetail,
                        // Panel cinematic params
                        timeOfDay: panel.timeOfDay,
                        focalLength: panel.focalLength,
                        depthOfField: panel.depthOfField,
                    });
                    finalPrompt = aiResult.prompt;
                    finalNegativePrompt = aiResult.negativePrompt;
                } catch (retryErr) {
                    console.error('[MotionPlanner] AI prompt retry failed, using fallback:', retryErr);
                    // Fallback to static builder with sanitized action
                    const fallbackSanitizedAction = (await sanitizeGenerationText(currentAction, episodeConfig, seriesConfig)) || currentAction;
                    finalPrompt = buildVideoPrompt({
                        action: fallbackSanitizedAction,
                        cameraMotion: panel.cameraMotion,
                        cameraAngle: panel.cameraType,
                        emotion: panel.emotion,
                        rhythmTag: panel.rhythmTag,
                        duration: baseDuration,
                    });
                }
            } else {
                console.error('[MotionPlanner] AI prompt failed, using fallback:', error);
                // Fallback to static builder
                finalPrompt = buildVideoPrompt({
                    action: currentAction,
                    cameraMotion: panel.cameraMotion,
                    cameraAngle: panel.cameraType,
                    emotion: panel.emotion,
                    rhythmTag: panel.rhythmTag,
                    duration: baseDuration,
                });
            }
        }
    } else if (!options.skipInference) {
        // Non-Sora models with AI enabled (Standard Video Models)
        // Use the Standard Prompt Generator (No time-codes, visual focus)
        try {
            // Merge global negative prompt with panel-specific negative prompt
            const mergedNegativePrompt = [
                panel.globalNegativePrompt,
                currentNegativePrompt
            ].filter(Boolean).join(', ') || null;

            const aiResult = await generateStandardVideoPromptWithAI({
                action: panel.action,
                cameraMotion: cameraMotion,
                cameraType: panel.cameraType,
                emotion: panel.emotion,
                rhythmTag: panel.rhythmTag,
                duration: panel.videoDuration || undefined,
                enrichmentContext: panel.visualEnrichment || null,
                characterContext: currentCharactersOnScreen,
                settingContext: currentSceneDescription,
                previousShotContext: panel.previousShotContext,
                negativePrompt: mergedNegativePrompt,
                styleConfig: panel.styleConfig,
                aspectRatio: panel.aspectRatio,
                styleDetail: panel.styleDetail,
                // Panel cinematic params
                timeOfDay: panel.timeOfDay,
                focalLength: panel.focalLength,
                depthOfField: panel.depthOfField,
            });

            finalPrompt = aiResult.prompt;
            finalNegativePrompt = aiResult.negativePrompt;

            console.log('[MotionPlanner] Standard AI prompt:', finalPrompt.substring(0, 100));

        } catch (error) {
            console.warn('[MotionPlanner] Standard AI prompt generation failed, falling back:', error);
            // Fallback to manual injection below
            useFallback = true;
        }
    } else {
        useFallback = true;
    }



    // Fallback context appending and style injection for non-Sora models (or if AI failed)
    // Also used when skipInference is true
    if (useFallback) {
        // Apply style injection for non-Sora models (simple concatenation)
        const { injectStyleToPrompt } = await import('@/lib/video/aiSoraPrompt');

        finalPrompt = injectStyleToPrompt(
            finalPrompt,
            panel.styleConfig,
            panel.aspectRatio,
            panel.styleDetail,
            // Panel cinematic params
            {
                timeOfDay: panel.timeOfDay,
                focalLength: panel.focalLength,
                depthOfField: panel.depthOfField
            }
        );

        // Merge global negative prompt for non-Sora models
        const mergedNegativePrompt = [
            panel.globalNegativePrompt,
            currentNegativePrompt
        ].filter(Boolean).join(', ') || null;

        finalNegativePrompt = mergedNegativePrompt || motionInference.negativePrompt;

        // Append context information as before
        const contextPrompts: string[] = [];
        if (currentCharactersOnScreen) {
            contextPrompts.push(`Characters: ${currentCharactersOnScreen}`);
        }
        if (currentSceneDescription) {
            contextPrompts.push(`Setting: ${currentSceneDescription}`);
        }

        if (contextPrompts.length > 0) {
            finalPrompt = `${finalPrompt}. ${contextPrompts.join('. ')}`;
        }
    }

    // Final sanitize before creating spec (these are the final prompts sent to video API)
    // Only sanitize if they're long enough to warrant it (handled by contentSanitizer)
    const sanitizedFinalPrompt = (await sanitizeGenerationText(finalPrompt, episodeConfig, seriesConfig)) || finalPrompt;
    const sanitizedFinalNegativePrompt = (await sanitizeGenerationText(finalNegativePrompt, episodeConfig, seriesConfig)) || finalNegativePrompt;

    // Create ShotSpec
    const spec = createDefaultVideoShotSpec(panel.id, startImage, sanitizedFinalPrompt, parameters);

    // Pass audio generation flag to vendor params
    if (panel.enableModelAudio && modelCaps.supportsAudio) {
        spec.vendorParams = {
            ...spec.vendorParams,
            style_preset: 'with_audio',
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

    // Set aspect ratio if available (crucial for accurate generation)
    if (panel.aspectRatio) {
        spec.inputs.aspectRatio = panel.aspectRatio;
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
