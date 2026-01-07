/**
 * Config Builder
 * Builds final video director configurations from AI recommendations and analysis results
 */

import type { SoundDesignSpec, SoundEffectTrigger, BGMPlan, VoiceConfig } from "@/types/episode";
import { isValidBGMMood, getBPMRangeForMood, type BGMMood } from "@/lib/audio/soundDesign";
import type { VisualVideoParams, VisualAudioParams } from "./visualParameterAnalysis";
import type { PanelEnrichment } from "./panelEnricher";
import {
    validateCameraMotion,
    validateCameraAngle,
    validateTransitionType,
    validateRhythmTag,
    validateDuration,
    validateBGMMood,
    validateSoundEffect,
} from "./videoConfigBuilder";

export interface VideoDirectorConfig {
    panelId: string;
    // Video parameters
    duration: number;
    cameraMotion: string;
    cameraAngle: string | null;
    transitionType: string;
    rhythmTag: string | null;
    timelineConfig?: {
        timelineStart?: number;
        subtitleInTime?: number;
        subtitleOutTime?: number;
    };
    // Audio parameters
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
    bgmMood: string; // Legacy field, kept for backward compatibility
    soundDesign?: SoundDesignSpec;
    bgmNarrationAdjustment?: {
        volumeReduction?: number;
        fadeOutBeforeNarration?: boolean;
        fadeInAfterNarration?: boolean;
    };
    useEndFrame?: boolean; // AI recommendation: whether to use end frame
    reasoning: string;
}

export interface PanelAnalysisInputForConfig {
    id: string;
    order: number;
    emotion: string | null;
    characters?: Array<{
        id: string;
        voiceId: string | null;
    }>;
    prevPanel: {
        transitionType: string | null;
    } | null;
    currentConfig: {
        duration: number | null;
        cameraMotion: string | null;
        cameraAngle: string | null;
        transitionType: string | null;
        rhythmTag: string | null;
    } | null;
    soundDesignSpec?: string | null;
    // Allow additional fields for compatibility
    [key: string]: unknown;
}

export interface AIConfig {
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
    reasoning: string;
}

/**
 * Build final video director config from AI recommendations and analysis results
 */
export function buildVideoDirectorConfig(
    panel: PanelAnalysisInputForConfig | { id: string; order: number; emotion: string | null; characters?: Array<{ id: string; voiceId: string | null }>; prevPanel: { transitionType: string | null } | null; currentConfig: { duration: number | null; cameraMotion: string | null; cameraAngle: string | null; transitionType: string | null; rhythmTag: string | null } | null; soundDesignSpec?: string | null },
    config: AIConfig,
    scope: "audio" | "video" | "all",
    visualVideoResult: VisualVideoParams | null = null,
    visualAudioResult: VisualAudioParams | null = null,
    dialogueAnalysisResult: (Partial<VoiceConfig> & { confidence: number; reasoning: string }) | null = null,
    visualEnrichment: PanelEnrichment | null = null
): VideoDirectorConfig {
    // Build final config based on scope
    const finalConfig: VideoDirectorConfig = {
        panelId: panel.id,
        duration: 5, // Default
        cameraMotion: "static", // Default
        cameraAngle: null,
        transitionType: "cut", // Default
        rhythmTag: null,
        bgmMood: "calm", // Default
        reasoning: config.reasoning || ""
    };

    // Process video parameters (if scope includes video)
    if (scope === "all" || scope === "video") {
        const enrichmentDuration = visualEnrichment?.durationHint;
        const durationHintValue = enrichmentDuration?.max ?? enrichmentDuration?.min;

        // Use AI recommendation or visual analysis result or current config
        const aiDuration = config.duration;
        const visualDuration = visualVideoResult?.duration;
        finalConfig.duration = validateDuration(
            aiDuration || visualDuration || durationHintValue || panel.currentConfig?.duration,
            5
        );

        const aiCameraMotion = config.cameraMotion;
        const visualCameraMotion = visualVideoResult?.cameraMotion;
        finalConfig.cameraMotion = validateCameraMotion(
            aiCameraMotion || visualCameraMotion || visualEnrichment?.camera?.motion || panel.currentConfig?.cameraMotion,
            "static"
        );

        const aiCameraAngle = config.cameraAngle;
        const visualCameraAngle = visualVideoResult?.cameraAngle;
        finalConfig.cameraAngle = validateCameraAngle(
            aiCameraAngle !== undefined ? aiCameraAngle : (visualCameraAngle || visualEnrichment?.shot?.angle || panel.currentConfig?.cameraAngle),
            null
        );

        const aiTransition = config.transitionType;
        let transition = validateTransitionType(
            aiTransition || visualEnrichment?.transition?.type || panel.currentConfig?.transitionType,
            "cut"
        );

        // Optimize transition based on previous panel
        if (panel.prevPanel?.transitionType === "fade" && transition === "cut") {
            transition = "fade";
        }
        finalConfig.transitionType = transition;

        const aiRhythmTag = config.rhythmTag;
        const visualRhythmTag = visualVideoResult?.rhythmTag;
        finalConfig.rhythmTag = validateRhythmTag(
            aiRhythmTag !== undefined ? aiRhythmTag : (visualRhythmTag || visualEnrichment?.camera?.rhythmTagHint || panel.currentConfig?.rhythmTag),
            null
        );

        // Timeline config
        if (config.timelineConfig) {
            finalConfig.timelineConfig = {
                timelineStart: config.timelineConfig.timelineStart,
                subtitleInTime: config.timelineConfig.subtitleInTime,
                subtitleOutTime: config.timelineConfig.subtitleOutTime,
            };
        }
    } else {
        // Keep existing video config when scope is audio-only
        finalConfig.duration = panel.currentConfig?.duration || 5;
        finalConfig.cameraMotion = panel.currentConfig?.cameraMotion || "static";
        finalConfig.cameraAngle = panel.currentConfig?.cameraAngle || null;
        finalConfig.transitionType = panel.currentConfig?.transitionType || "cut";
        finalConfig.rhythmTag = panel.currentConfig?.rhythmTag || null;
    }

    // Process audio parameters (if scope includes audio)
    if (scope === "all" || scope === "audio") {
        // BGM Mood
        const aiBgmMood = config.bgmMood;
        const visualBgmMood = visualAudioResult?.bgmMood;
        finalConfig.bgmMood = validateBGMMood(
            aiBgmMood || visualBgmMood || visualEnrichment?.audio?.bgmMoodHint,
            "calm"
        );

        // Voice Config (from dialogue analysis or AI recommendation)
        if (config.voiceConfig || dialogueAnalysisResult) {
            finalConfig.voiceConfig = {
                ...(config.voiceConfig || {}),
                ...(dialogueAnalysisResult ? {
                    timbre: dialogueAnalysisResult.timbre || config.voiceConfig?.timbre,
                    speed: dialogueAnalysisResult.speed || config.voiceConfig?.speed,
                    emotionVariation: dialogueAnalysisResult.emotionVariation ?? config.voiceConfig?.emotionVariation,
                    speechHabits: dialogueAnalysisResult.speechHabits || config.voiceConfig?.speechHabits,
                } : {}),
                voiceId: config.voiceConfig?.voiceId || (panel.characters && panel.characters.length > 0 ? (panel.characters[0].voiceId || "default") : "default")
            } as VoiceConfig;
        }

        // Narration
        if (config.narration) {
            finalConfig.narration = config.narration;
        }

        // Volume Balance
        if (config.volumeBalance) {
            finalConfig.volumeBalance = config.volumeBalance;
        }

        // Sound Design
        const soundDesign: SoundDesignSpec = {};

        // Voice Line
        if (config.soundDesign?.voiceLine || finalConfig.voiceConfig) {
            soundDesign.voiceLine = {
                characterId: config.soundDesign?.voiceLine?.characterId || (panel.characters && panel.characters.length > 0 ? panel.characters[0].id : undefined),
                voiceConfig: config.soundDesign?.voiceLine?.voiceConfig || finalConfig.voiceConfig,
                emotionOverride: config.soundDesign?.voiceLine?.emotionOverride || panel.emotion || undefined,
            };
        }

        // Sound Effects (from AI or visual analysis)
        const aiSoundEffects = config.soundDesign?.soundEffects;
        const visualSoundEffects = visualAudioResult?.soundEffects;
        const enrichmentSoundEffects = visualEnrichment?.audio?.sfx;
        const soundEffectsToUse = aiSoundEffects || visualSoundEffects || enrichmentSoundEffects;

        if (soundEffectsToUse && Array.isArray(soundEffectsToUse)) {
            const validSoundEffects: SoundEffectTrigger[] = soundEffectsToUse
                .map(sfx => validateSoundEffect(sfx, finalConfig.duration))
                .filter((sfx): sfx is SoundEffectTrigger => sfx !== null);

            if (validSoundEffects.length > 0) {
                soundDesign.soundEffects = validSoundEffects;
            }
        }

        // BGM Plan
        if (config.soundDesign?.bgm) {
            const bgm = config.soundDesign.bgm;
            const validBgmMood: BGMMood = isValidBGMMood(bgm.mood) ? bgm.mood : finalConfig.bgmMood as BGMMood;

            let bpmRange: [number, number];
            if (bgm.bpmRange && Array.isArray(bgm.bpmRange) && bgm.bpmRange.length === 2) {
                const [min, max] = bgm.bpmRange;
                bpmRange = [
                    Math.max(40, Math.min(180, min)),
                    Math.max(40, Math.min(180, max))
                ];
            } else {
                bpmRange = getBPMRangeForMood(validBgmMood);
            }

            const bgmPlan: BGMPlan = {
                mood: validBgmMood,
                bpmRange,
                entryPoint: typeof bgm.entryPoint === "number"
                    ? Math.max(0, Math.min(finalConfig.duration, bgm.entryPoint))
                    : 0,
                climaxPoint: typeof bgm.climaxPoint === "number"
                    ? Math.max(0, Math.min(finalConfig.duration, bgm.climaxPoint))
                    : finalConfig.duration * 0.6,
                fadeIn: typeof bgm.fadeIn === "boolean" ? bgm.fadeIn : true,
                fadeOut: typeof bgm.fadeOut === "boolean" ? bgm.fadeOut : false,
                narrationAdjustment: bgm.narrationAdjustment || config.bgmNarrationAdjustment,
            };
            soundDesign.bgm = bgmPlan;
        } else if (finalConfig.bgmMood) {
            // Create default BGM plan if not provided
            const bpmRange = getBPMRangeForMood(finalConfig.bgmMood as BGMMood);
            soundDesign.bgm = {
                mood: finalConfig.bgmMood as BGMMood,
                bpmRange,
                entryPoint: 0,
                climaxPoint: finalConfig.duration * 0.6,
                fadeIn: true,
                fadeOut: false,
            };
        }

        if (Object.keys(soundDesign).length > 0) {
            finalConfig.soundDesign = soundDesign;
        }

        // BGM Narration Adjustment (global)
        if (config.bgmNarrationAdjustment) {
            finalConfig.bgmNarrationAdjustment = config.bgmNarrationAdjustment;
        }
    } else {
        // Keep existing audio config when scope is video-only
        // Parse existing soundDesignSpec if available
        if (panel.soundDesignSpec) {
            try {
                finalConfig.soundDesign = JSON.parse(panel.soundDesignSpec);
            } catch {
                // Ignore parse errors
            }
        }
    }

    return finalConfig;
}
