/**
 * Motion Planner - PRD 0.8 ShotSpec Generator
 *
 * Automatically generates ShotSpec from Panel data.
 * Infers motion, camera movements, and prompts from static images and metadata.
 */

import { genAI, buildContentArray } from '../geminiConfig';
import { getEffectiveModel } from "@/lib/config/server";
import {
    VideoShotSpec,
    createDefaultVideoShotSpec,
    VideoModelParameters,
} from '@/types/shotSpec';
import { buildVideoPrompt } from '@/lib/video/videoPromptBuilder';
import { generateSoraPromptWithAI } from '@/lib/video/aiSoraPrompt';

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
    // Chain context for continuation chains
    chainContext?: {
        isInChain: boolean;
        isChainHead: boolean;
        positionInChain: number;
        chainLength: number;
        chainTotalDuration: number;
        startTimeInChain?: number;
        chainHeadAction?: string | null;
        progressRatio: number;
    } | null;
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
        const response = await genAI.models.generateContent({
            model: getEffectiveModel("action_analysis", "text"),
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
    options: ShotSpecOptions = {}
): Promise<VideoShotSpec> {
    // Get start image
    const startImage = panel.imageUrl;
    if (!startImage) {
        throw new Error('Panel has no image for ShotSpec generation');
    }

    // Determine duration from panel settings or rhythm
    const baseDuration = panel.videoDuration
        ?? (panel.rhythmTag ? RHYTHM_DURATION_MAP[panel.rhythmTag] : undefined)
        ?? options.duration
        ?? 5;

    // Infer motion if not skipping
    let motionInference: MotionInference;
    if (options.skipInference) {
        motionInference = inferMotionFromRules(panel.action, panel.emotion, panel.cameraType);
    } else {
        motionInference = await inferMotionFromAction(
            panel.action,
            panel.emotion,
            panel.cameraType
        );
    }

    // Use panel's cameraMotion if set, otherwise use inferred
    const cameraMotion = (panel.cameraMotion as VideoModelParameters['cameraMotion'])
        || motionInference.cameraMotion;

    // Build parameters
    const modelName = (options.model || panel.videoModel || 'volcengine-seedance') as VideoModelParameters['model'];
    const parameters: VideoModelParameters = {
        model: modelName,
        duration: baseDuration,
        fps: 24,
        motionLevel: motionInference.motionLevel,
        cameraMotion,
    };

    // Build enhanced prompt for Sora/GPTProto models
    // These models benefit from more explicit motion and camera descriptions
    const isSoraModel = modelName.includes('sora') || modelName.includes('gptproto');

    let finalPrompt = motionInference.motionPrompt;
    let finalNegativePrompt = panel.negativePrompt || motionInference.negativePrompt;

    if (isSoraModel && !options.skipInference) {
        // Use AI to generate optimized Sora prompt
        try {
            const aiResult = await generateSoraPromptWithAI({
                action: panel.action,
                cameraMotion: panel.cameraMotion,
                cameraType: panel.cameraType,
                emotion: panel.emotion,
                rhythmTag: panel.rhythmTag,
                duration: baseDuration,
                enrichmentContext: panel.visualEnrichment,
                chainContext: panel.chainContext,
            });

            finalPrompt = aiResult.prompt;
            finalNegativePrompt = aiResult.negativePrompt;

            console.log('[MotionPlanner] Sora AI prompt:', finalPrompt.substring(0, 100));
        } catch (error) {
            console.error('[MotionPlanner] AI prompt failed, using fallback:', error);
            // Fallback to static builder
            finalPrompt = buildVideoPrompt({
                action: panel.action,
                cameraMotion: panel.cameraMotion,
                cameraAngle: panel.cameraType,
                emotion: panel.emotion,
                rhythmTag: panel.rhythmTag,
                duration: baseDuration,
                chainContext: panel.chainContext,
            });
        }
    }

    // Enhance prompt with consistency context for chain generation
    // This ensures characters and settings remain consistent even if visual continuity drifts
    const contextPrompts: string[] = [];
    if (panel.charactersOnScreen) {
        contextPrompts.push(`Characters: ${panel.charactersOnScreen}`);
    }
    if (panel.sceneDescription) {
        contextPrompts.push(`Setting: ${panel.sceneDescription}`);
    }

    // Add chain context for continuation chains
    if (panel.chainContext?.isInChain) {
        const { isChainHead, positionInChain, chainLength, progressRatio, chainHeadAction } = panel.chainContext;

        if (isChainHead) {
            // Chain head: emphasize this is the beginning of a continuous action
            contextPrompts.push('beginning of continuous motion sequence');
        } else {
            // Chain member: emphasize continuity from previous shot
            const phaseDesc = progressRatio < 0.3 ? 'early phase'
                : progressRatio < 0.7 ? 'mid phase'
                    : 'completing phase';
            contextPrompts.push(`${phaseDesc} of continuous motion (${positionInChain + 1}/${chainLength})`);
            contextPrompts.push('seamlessly continuing from previous shot');

            // Reference chain head action for consistency
            if (chainHeadAction && chainHeadAction !== panel.action) {
                contextPrompts.push(`part of: ${chainHeadAction}`);
            }
        }
    }

    if (contextPrompts.length > 0) {
        // Append context to prompt without overriding the action description
        finalPrompt = `${finalPrompt}. ${contextPrompts.join('. ')}`;
    }

    // Create ShotSpec
    const spec = createDefaultVideoShotSpec(panel.id, startImage, finalPrompt, parameters);

    // Pass audio generation flag to vendor params
    if (panel.enableModelAudio) {
        spec.vendorParams = {
            ...spec.vendorParams,
            style_preset: 'with_audio',
        };
    }

    // Add end image if provided (for keyframe constraint)
    if (options.endImageUrl || panel.endImageUrl) {
        spec.inputs.endImage = options.endImageUrl || panel.endImageUrl || undefined;
    }

    // Set negative prompt
    spec.inputs.negativePrompt = finalNegativePrompt;

    // Set character reference URL
    if (panel.characterReferenceUrl) {
        spec.inputs.characterReferenceUrl = panel.characterReferenceUrl;
    }

    return spec;
}

/**
 * Generate ShotSpecs for all panels in a episode
 */
export async function generateShotSpecsForEpisode(
    panels: PanelInput[],
    options: ShotSpecOptions = {}
): Promise<VideoShotSpec[]> {
    const specs: VideoShotSpec[] = [];

    for (let i = 0; i < panels.length; i++) {
        const panel = panels[i];

        // For keyframe constraint, use next panel's image as end image
        const nextPanel = panels[i + 1];
        const endImageUrl = nextPanel?.imageUrl || undefined;

        const spec = await generateShotSpecFromPanel(panel, {
            ...options,
            endImageUrl: options.endImageUrl || endImageUrl,
        });

        specs.push(spec);
    }

    return specs;
}
