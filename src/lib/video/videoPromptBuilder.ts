/**
 * Video Prompt Builder
 * 
 * Constructs optimized prompts for Sora 2 video generation by combining
 * panel metadata (action, camera, emotion) into rich, descriptive prompts.
 */

import type { Panel } from "@/types/episode";

// =============================================================================
// Camera Motion Descriptions
// =============================================================================

const CAMERA_MOTION_DESCRIPTIONS: Record<string, string> = {
    // Static
    'static': 'static camera, fixed frame',
    'none': 'static camera',

    // Pan movements
    'pan-left': 'camera slowly pans left',
    'pan-right': 'camera slowly pans right',
    'pan': 'camera pans horizontally',

    // Tilt movements
    'tilt-up': 'camera tilts upward',
    'tilt-down': 'camera tilts downward',
    'tilt': 'camera tilts vertically',

    // Zoom movements
    'zoom-in': 'camera smoothly zooms in',
    'zoom-out': 'camera smoothly zooms out',
    'zoom': 'camera zooms',

    // Dolly/Track movements
    'dolly-in': 'camera dollies forward toward subject',
    'dolly-out': 'camera dollies backward from subject',
    'dolly': 'camera moves on dolly track',
    'track-left': 'camera tracks left following subject',
    'track-right': 'camera tracks right following subject',
    'track': 'camera tracks alongside subject',

    // Complex movements
    'orbit': 'camera orbits around subject',
    'crane-up': 'camera cranes upward',
    'crane-down': 'camera cranes downward',
    'handheld': 'handheld camera with subtle movement',
    'steadicam': 'smooth steadicam following shot',

    // Push/Pull
    'push-in': 'camera pushes in toward subject',
    'pull-out': 'camera pulls back from subject',
};

// =============================================================================
// Camera Angle Descriptions
// =============================================================================

const CAMERA_ANGLE_DESCRIPTIONS: Record<string, string> = {
    'eye-level': 'eye-level shot',
    'low-angle': 'low angle shot looking up',
    'high-angle': 'high angle shot looking down',
    'bird-eye': "bird's eye view from above",
    'worm-eye': "worm's eye view from below",
    'dutch': 'dutch angle tilted frame',
    'over-shoulder': 'over the shoulder shot',
    'pov': 'point of view shot',
};

// =============================================================================
// Emotion/Mood Descriptions
// =============================================================================

const EMOTION_DESCRIPTIONS: Record<string, string> = {
    // Positive emotions
    'happy': 'joyful and uplifting atmosphere',
    'excited': 'energetic and dynamic mood',
    'peaceful': 'calm and serene atmosphere',
    'hopeful': 'hopeful and optimistic tone',
    'romantic': 'romantic and tender mood',

    // Negative emotions
    'sad': 'melancholic and somber atmosphere',
    'angry': 'intense and aggressive mood',
    'fearful': 'tense and suspenseful atmosphere',
    'anxious': 'uneasy and nervous mood',

    // Neutral/Complex
    'mysterious': 'mysterious and intriguing atmosphere',
    'nostalgic': 'nostalgic and wistful mood',
    'dramatic': 'dramatic and intense atmosphere',
    'contemplative': 'thoughtful and reflective mood',
    'neutral': 'neutral atmosphere',
};

// =============================================================================
// Visual Style Descriptions
// =============================================================================

const STYLE_DESCRIPTIONS: Record<string, string> = {
    'cinematic': 'cinematic film style with dramatic lighting',
    'anime': 'anime style animation',
    'realistic': 'photorealistic style',
    'noir': 'film noir style with high contrast',
    'vintage': 'vintage film aesthetic',
    'modern': 'modern clean aesthetic',
    'fantasy': 'fantasy style with magical elements',
    'scifi': 'science fiction futuristic style',
};

// =============================================================================
// Rhythm/Pacing Descriptions
// =============================================================================

const RHYTHM_DESCRIPTIONS: Record<string, string> = {
    'slow': 'slow paced, contemplative',
    'normal': 'steady pacing',
    'fast': 'fast paced, dynamic',
    'climax': 'intense climactic moment',
    'tension': 'building tension',
    'release': 'tension release, calming',
};

// =============================================================================
// Main Builder
// =============================================================================

export interface VideoPromptConfig {
    /** Main action/scene description */
    action: string;
    /** Camera motion type */
    cameraMotion?: string | null;
    /** Camera angle */
    cameraAngle?: string | null;
    /** Emotional tone */
    emotion?: string | null;
    /** Visual style */
    style?: string | null;
    /** Rhythm/pacing tag */
    rhythmTag?: string | null;
    /** Video duration in seconds */
    duration?: number;
    /** Additional positive prompts */
    additionalPrompts?: string[];
    /** Negative prompts to avoid */
    negativePrompts?: string[];
    /** Chain context for continuation chains */
    chainContext?: {
        isInChain: boolean;
        isChainHead: boolean;
        positionInChain: number;
        chainLength: number;
        progressRatio: number;
        chainHeadAction?: string | null;
    } | null;
}

/**
 * Build an optimized video prompt for Sora 2
 */
export function buildVideoPrompt(config: VideoPromptConfig): string {
    const parts: string[] = [];

    // 1. Main action description (required)
    if (config.action?.trim()) {
        parts.push(config.action.trim());
    }

    // 2. Camera motion
    if (config.cameraMotion) {
        const motionDesc = CAMERA_MOTION_DESCRIPTIONS[config.cameraMotion.toLowerCase()];
        if (motionDesc) {
            parts.push(motionDesc);
        }
    }

    // 3. Camera angle
    if (config.cameraAngle) {
        const angleDesc = CAMERA_ANGLE_DESCRIPTIONS[config.cameraAngle.toLowerCase()];
        if (angleDesc) {
            parts.push(angleDesc);
        }
    }

    // 4. Emotional atmosphere
    if (config.emotion) {
        const emotionDesc = EMOTION_DESCRIPTIONS[config.emotion.toLowerCase()];
        if (emotionDesc) {
            parts.push(emotionDesc);
        }
    }

    // 5. Visual style
    if (config.style) {
        const styleDesc = STYLE_DESCRIPTIONS[config.style.toLowerCase()];
        if (styleDesc) {
            parts.push(styleDesc);
        }
    }

    // 6. Rhythm/pacing
    if (config.rhythmTag) {
        const rhythmDesc = RHYTHM_DESCRIPTIONS[config.rhythmTag.toLowerCase()];
        if (rhythmDesc) {
            parts.push(rhythmDesc);
        }
    }

    // 7. Chain context for continuity
    if (config.chainContext?.isInChain) {
        const { isChainHead, progressRatio, chainHeadAction } = config.chainContext;
        if (isChainHead) {
            parts.push('initiating continuous motion');
        } else {
            const phase = progressRatio < 0.3 ? 'continuing'
                : progressRatio < 0.7 ? 'progressing'
                    : 'completing';
            parts.push(`${phase} motion flow`);
            if (chainHeadAction) {
                parts.push(`maintaining ${chainHeadAction}`);
            }
        }
    }

    // 8. Additional positive prompts
    if (config.additionalPrompts?.length) {
        parts.push(...config.additionalPrompts.filter(p => p.trim()));
    }

    // Join with commas for natural flow
    let prompt = parts.join(', ');

    // Add quality enhancers
    prompt += ', high quality, smooth motion';

    return prompt;
}

/**
 * Build video prompt from a Panel object
 */
export function buildVideoPromptFromPanel(
    panel: Panel,
    episodeStyle?: string | null
): string {
    // Parse additional constraints if available
    let additionalPrompts: string[] = [];
    if (panel.promptConstraints) {
        try {
            const constraints = typeof panel.promptConstraints === 'string'
                ? JSON.parse(panel.promptConstraints)
                : panel.promptConstraints;
            if (Array.isArray(constraints.positive)) {
                additionalPrompts = constraints.positive;
            }
        } catch {
            // Ignore parse errors
        }
    }

    return buildVideoPrompt({
        action: panel.action || '',
        cameraMotion: panel.cameraMotion,
        cameraAngle: panel.cameraAngle,
        emotion: panel.emotion,
        style: episodeStyle || undefined,
        rhythmTag: panel.rhythmTag,
        duration: panel.videoDuration || 5,
        additionalPrompts,
    });
}

/**
 * Get camera motion description for a motion type
 */
export function getCameraMotionDescription(motion: string): string | null {
    return CAMERA_MOTION_DESCRIPTIONS[motion.toLowerCase()] || null;
}

/**
 * Get emotion description for an emotion type
 */
export function getEmotionDescription(emotion: string): string | null {
    return EMOTION_DESCRIPTIONS[emotion.toLowerCase()] || null;
}
