/**
 * Video Config Builder
 * Utilities for building and validating video director configurations
 */

import type { SoundDesignSpec, SoundEffectTrigger, VoiceConfig } from "@/types/episode";
import { isValidBGMMood, SOUND_EFFECT_TYPES, type BGMMood, type SoundEffectType } from "@/lib/audio/soundDesign";
import { parseAIResponse, isValidEnum, clamp } from "./aiResponseParser";

// Valid enum values
const VALID_CAMERA_MOTIONS = ["zoom_in", "zoom_out", "pan_left", "pan_right", "shake", "static"] as const;
const VALID_CAMERA_ANGLES = ["eye-level", "high-angle", "low-angle", "dutch", "bird-eye", "worm-eye"] as const;
const VALID_TRANSITION_TYPES = ["cut", "fade", "dissolve", "wipe"] as const;
const VALID_RHYTHM_TAGS = ["slow", "normal", "fast", "dramatic", "pause"] as const;
const VALID_SFX_INTENSITIES = ["low", "medium", "high"] as const;

/**
 * Validate and normalize camera motion
 */
export function validateCameraMotion(value: unknown, fallback: string = "static"): string {
    return isValidEnum(value, VALID_CAMERA_MOTIONS) ? value : fallback;
}

/**
 * Validate and normalize camera angle
 */
export function validateCameraAngle(value: unknown, fallback: string | null = null): string | null {
    if (value === null || value === undefined) return fallback;
    return isValidEnum(value, VALID_CAMERA_ANGLES) ? value : fallback;
}

/**
 * Validate and normalize transition type
 */
export function validateTransitionType(value: unknown, fallback: string = "cut"): string {
    return isValidEnum(value, VALID_TRANSITION_TYPES) ? value : fallback;
}

/**
 * Validate and normalize rhythm tag
 */
export function validateRhythmTag(value: unknown, fallback: string | null = null): string | null {
    if (value === null || value === undefined) return fallback;
    return isValidEnum(value, VALID_RHYTHM_TAGS) ? value : fallback;
}

/**
 * Validate and normalize duration (clamp between 2 and maxDuration seconds)
 * Default maxDuration is 120 seconds to support long shots and extension panels
 */
export function validateDuration(value: unknown, fallback: number = 5, maxDuration: number = 120): number {
    if (typeof value === 'number' && !isNaN(value)) {
        return clamp(value, 2, maxDuration);
    }
    return fallback;
}

/**
 * Validate and normalize BGM mood
 */
export function validateBGMMood(value: unknown, fallback: BGMMood = "calm"): BGMMood {
    if (typeof value === 'string' && isValidBGMMood(value)) {
        return value as BGMMood;
    }
    return fallback;
}

/**
 * Validate and normalize sound effect
 */
export function validateSoundEffect(
    sfx: unknown,
    maxDuration: number
): SoundEffectTrigger | null {
    if (typeof sfx !== 'object' || sfx === null) return null;

    const obj = sfx as Record<string, unknown>;
    if (!('type' in obj) || !('triggerTime' in obj)) return null;
    if (typeof obj.triggerTime !== 'number') return null;
    if (!SOUND_EFFECT_TYPES.includes(obj.type as SoundEffectType)) return null;

    return {
        type: obj.type as SoundEffectType,
        triggerTime: clamp(obj.triggerTime, 0, maxDuration),
        intensity: isValidEnum(obj.intensity, VALID_SFX_INTENSITIES)
            ? obj.intensity
            : "medium",
        description: typeof obj.description === 'string' ? obj.description : undefined,
    };
}

/**
 * Build default video config
 */
export function buildDefaultVideoConfig(
    panelId: string,
    panel: {
        currentConfig?: {
            duration?: number | null;
            cameraMotion?: string | null;
            cameraAngle?: string | null;
            transitionType?: string | null;
            rhythmTag?: string | null;
        } | null;
    }
): {
    panelId: string;
    duration: number;
    cameraMotion: string;
    cameraAngle: string | null;
    transitionType: string;
    rhythmTag: string | null;
    bgmMood: string;
    reasoning: string;
    soundDesign?: SoundDesignSpec;
} {
    return {
        panelId,
        duration: panel.currentConfig?.duration || 5,
        cameraMotion: panel.currentConfig?.cameraMotion || "static",
        cameraAngle: panel.currentConfig?.cameraAngle || null,
        transitionType: panel.currentConfig?.transitionType || "cut",
        rhythmTag: panel.currentConfig?.rhythmTag || null,
        bgmMood: "calm",
        reasoning: "默认配置"
    };
}

/**
 * Parse AI batch configs from response text
 */
export function parseAIBatchConfigs(text: string): Array<{
    order: number;
    duration?: number;
    cameraMotion?: string;
    cameraAngle?: string | null;
    transitionType?: string;
    rhythmTag?: string | null;
    timelineConfig?: {
        timelineStart?: number;
        subtitleInTime?: number;
        subtitleOutTime?: number;
    };
    bgmMood?: string;
    voiceConfig?: VoiceConfig;
    narration?: {
        voiceConfig?: VoiceConfig;
        emotionOverride?: string;
        volume?: number;
    };
    volumeBalance?: {
        voiceVolume: number;
        bgmVolume: number;
        sfxVolume: number;
    };
    soundDesign?: {
        voiceLine?: {
            characterId?: string;
            voiceConfig?: VoiceConfig;
            emotionOverride?: string;
        };
        soundEffects?: Array<{
            type: string;
            triggerTime: number;
            intensity?: "low" | "medium" | "high";
            description?: string;
        }>;
        bgm?: {
            mood: string;
            bpmRange?: [number, number];
            entryPoint?: number;
            climaxPoint?: number;
            fadeIn?: boolean;
            fadeOut?: boolean;
            narrationAdjustment?: {
                volumeReduction?: number;
                fadeOutBeforeNarration?: boolean;
                fadeInAfterNarration?: boolean;
            };
        };
    };
    bgmNarrationAdjustment?: {
        volumeReduction?: number;
        fadeOutBeforeNarration?: boolean;
        fadeInAfterNarration?: boolean;
    };
    useEndFrame?: boolean;
    reasoning: string;
    sfxSuggestions?: string[];
}> {
    type BatchConfig = {
        order: number;
        duration?: number;
        cameraMotion?: string;
        cameraAngle?: string | null;
        transitionType?: string;
        rhythmTag?: string | null;
        timelineConfig?: {
            timelineStart?: number;
            subtitleInTime?: number;
            subtitleOutTime?: number;
        };
        bgmMood?: string;
        voiceConfig?: VoiceConfig;
        narration?: {
            voiceConfig?: VoiceConfig;
            emotionOverride?: string;
            volume?: number;
        };
        volumeBalance?: {
            voiceVolume: number;
            bgmVolume: number;
            sfxVolume: number;
        };
        soundDesign?: {
            voiceLine?: {
                characterId?: string;
                voiceConfig?: VoiceConfig;
                emotionOverride?: string;
            };
            soundEffects?: Array<{
                type: string;
                triggerTime: number;
                intensity?: "low" | "medium" | "high";
                description?: string;
            }>;
            bgm?: {
                mood: string;
                bpmRange?: [number, number];
                entryPoint?: number;
                climaxPoint?: number;
                fadeIn?: boolean;
                fadeOut?: boolean;
                narrationAdjustment?: {
                    volumeReduction?: number;
                    fadeOutBeforeNarration?: boolean;
                    fadeInAfterNarration?: boolean;
                };
            };
        };
        bgmNarrationAdjustment?: {
            volumeReduction?: number;
            fadeOutBeforeNarration?: boolean;
            fadeInAfterNarration?: boolean;
        };
        useEndFrame?: boolean;
        reasoning: string;
        sfxSuggestions?: string[];
    };

    return parseAIResponse<BatchConfig[]>(
        text,
        [],
        (val): val is BatchConfig[] => Array.isArray(val)
    );
}

