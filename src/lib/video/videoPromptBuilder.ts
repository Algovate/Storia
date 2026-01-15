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

// =============================================================================
// Standard Video Prompt Builder (Template-based, No AI)
// =============================================================================

/**
 * Build a standard video prompt using template (no AI, cost-effective)
 * For standard video models like Seedance, Runway, Kling, etc.
 * 
 * This template-based approach combines all input parameters into a structured
 * prompt without using AI, saving costs while maintaining functionality.
 */
export function buildStandardVideoPrompt(input: {
    /** Scene/action description from panel */
    action: string;
    /** Camera motion type */
    cameraMotion?: string | null;
    /** Camera type/angle */
    cameraType?: string | null;
    /** Emotional tone */
    emotion?: string | null;
    /** Rhythm tag for pacing */
    rhythmTag?: string | null;
    /** Persistent character definitions and appearance */
    characterContext?: string | null;
    /** Persistent setting/environment description */
    settingContext?: string | null;
    /** Narrative context from previous shot */
    previousShotContext?: string | null;
    /** JSON string or object with AI enriched details */
    enrichmentContext?: Record<string, unknown> | null;
    /** Global style configuration from Series/Episode */
    styleConfig?: {
        colorContext?: string | null;
        lightingContext?: string | null;
        textureContext?: string | null;
        cameraContext?: string | null;
        globalTone?: string | null;
    };
    /** Aspect ratio hint for composition */
    aspectRatio?: string | null;
    /** Additional style details */
    styleDetail?: string | null;
    /** Panel-specific cinematic parameters */
    timeOfDay?: string | null;
    focalLength?: string | null;
    depthOfField?: string | null;
}): {
    prompt: string;
    negativePrompt: string;
    confidence: number;
} {
    const parts: string[] = [];

    // 1. Main action (required)
    if (input.action?.trim()) {
        parts.push(input.action.trim());
    }

    // 2. Character context (if provided, enhance the action)
    if (input.characterContext?.trim()) {
        parts.push(`featuring ${input.characterContext.trim()}`);
    }

    // 3. Setting/Environment context
    if (input.settingContext?.trim()) {
        parts.push(`in ${input.settingContext.trim()}`);
    }

    // 4. Camera motion (use template descriptions)
    if (input.cameraMotion) {
        const motionDesc = CAMERA_MOTION_DESCRIPTIONS[input.cameraMotion.toLowerCase()];
        if (motionDesc) {
            parts.push(motionDesc);
        } else {
            // Fallback: use the raw value
            parts.push(`camera ${input.cameraMotion}`);
        }
    }

    // 5. Camera angle/type
    if (input.cameraType) {
        const angleDesc = CAMERA_ANGLE_DESCRIPTIONS[input.cameraType.toLowerCase()];
        if (angleDesc) {
            parts.push(angleDesc);
        } else {
            parts.push(`${input.cameraType} shot`);
        }
    }

    // 6. Emotional atmosphere
    if (input.emotion) {
        const emotionDesc = EMOTION_DESCRIPTIONS[input.emotion.toLowerCase()];
        if (emotionDesc) {
            parts.push(emotionDesc);
        }
    }

    // 7. Rhythm/pacing
    if (input.rhythmTag) {
        const rhythmDesc = RHYTHM_DESCRIPTIONS[input.rhythmTag.toLowerCase()];
        if (rhythmDesc) {
            parts.push(rhythmDesc);
        }
    }

    // 8. Previous shot context (for continuity)
    if (input.previousShotContext?.trim()) {
        // Add as a subtle continuation hint
        const prevContext = input.previousShotContext.trim();
        // Only add if it's not too long
        if (prevContext.length < 100) {
            parts.push(`continuing from ${prevContext}`);
        }
    }

    // 9. Enrichment context (extract key visual details from visualEnrichment)
    // This is important - it contains AI-generated visual enhancements
    if (input.enrichmentContext) {
        try {
            const enrichment = input.enrichmentContext;
            const enrichmentParts: string[] = [];

            if (typeof enrichment === 'object' && enrichment !== null) {
                // Extract common visual properties from enrichment
                if ('visualDetails' in enrichment && typeof enrichment.visualDetails === 'string') {
                    enrichmentParts.push(enrichment.visualDetails);
                }
                if ('atmosphere' in enrichment && typeof enrichment.atmosphere === 'string') {
                    enrichmentParts.push(enrichment.atmosphere);
                }
                if ('lighting' in enrichment && typeof enrichment.lighting === 'string') {
                    enrichmentParts.push(enrichment.lighting);
                }
                if ('mood' in enrichment && typeof enrichment.mood === 'string') {
                    enrichmentParts.push(enrichment.mood);
                }
                if ('texture' in enrichment && typeof enrichment.texture === 'string') {
                    enrichmentParts.push(enrichment.texture);
                }
                // If it's a string value, use it directly
                if (enrichmentParts.length === 0 && typeof enrichment === 'string') {
                    enrichmentParts.push(enrichment);
                }
            }

            if (enrichmentParts.length > 0) {
                parts.push(...enrichmentParts);
            }
        } catch {
            // Ignore parsing errors
        }
    }

    // Build base prompt
    let prompt = parts.join(', ');

    // 10. Explicitly add visual style parameters with clear labels
    const styleSections: string[] = [];

    // Global tone first (sets overall mood)
    if (input.styleConfig?.globalTone) {
        styleSections.push(`Tone: ${input.styleConfig.globalTone}`);
    }

    // Visual style elements with explicit labels
    if (input.styleConfig?.lightingContext) {
        styleSections.push(`Lighting: ${input.styleConfig.lightingContext}`);
    }

    if (input.styleConfig?.colorContext) {
        styleSections.push(`Color Grade: ${input.styleConfig.colorContext}`);
    }

    if (input.styleConfig?.textureContext) {
        styleSections.push(`Texture/Film: ${input.styleConfig.textureContext}`);
    }

    if (input.styleConfig?.cameraContext) {
        styleSections.push(`Camera Language: ${input.styleConfig.cameraContext}`);
    }

    // Cinematic params (time of day, focal length, depth of field)
    if (input.timeOfDay || input.focalLength || input.depthOfField) {
        // Dynamic import to avoid circular dependency
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { getPanelCinematicPrompt } = require('@/types/cinematic');
        const panelPrompt = getPanelCinematicPrompt({
            timeOfDay: input.timeOfDay || undefined,
            focalLength: input.focalLength || undefined,
            depthOfField: input.depthOfField || undefined,
        });
        if (panelPrompt) {
            styleSections.push(`Cinematic Shot: ${panelPrompt}`);
        }
    }

    // Aspect ratio hint
    if (input.aspectRatio) {
        styleSections.push(`Aspect Ratio: ${input.aspectRatio}`);
    }

    // Custom style detail
    if (input.styleDetail) {
        styleSections.push(`Style Detail: ${input.styleDetail}`);
    }

    // Append style sections to prompt with clear separation
    if (styleSections.length > 0) {
        prompt = `${prompt}, ${styleSections.join(', ')}`;
    }

    // 11. Add quality enhancers (standard for all video models)
    prompt += ', high quality, smooth motion, cinematic';

    // Build negative prompt (standard keywords)
    const negativePrompt = 'blurry, low quality, distorted, watermark, text, signature, bad anatomy, deformed';

    return {
        prompt: prompt.trim(),
        negativePrompt,
        confidence: 0.9, // Template-based, high confidence
    };
}
