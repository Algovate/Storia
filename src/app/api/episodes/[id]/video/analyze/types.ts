/**
 * Types for Video Director AI Analysis
 */

import type { SoundDesignSpec, VoiceConfig } from "@/types/episode";
import type { PanelEnrichment } from "@/lib/ai/panelEnricher";
import type { PanelChainType } from "@/types/episode";

/**
 * Video director configuration for a panel
 */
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
    reasoning: string;
}

/**
 * Simplified character type for analysis (only fields needed for voice parameter recommendation)
 */
export interface CharacterForAnalysis {
    id: string;
    name: string;
    gender: string | null;
    ageRange: string | null;
    profession: string | null;
    personality: string | null;
    voiceConfig: string | null; // JSON string
    voiceId: string | null;
}

/**
 * Panel data prepared for AI analysis
 */
export interface PanelAnalysisInput {
    id: string;
    order: number;
    action: string;
    emotion: string | null;
    dialogue: string | null;
    actionSemantic: string | null;
    cameraType: string | null;
    cameraAngle: string | null;
    rhythmTag: string | null;
    sceneId: string | null;
    sceneMood: string | null;
    sceneSetting: string | null;
    imageUrl: string | null;
    imageData?: string | null; // Base64 encoded image data
    imageMimeType?: string | null;
    endImageUrl?: string | null; // End frame image URL (for chain validation)
    characters?: CharacterForAnalysis[]; // Characters for voice parameter recommendation
    prevPanel: {
        action: string;
        emotion: string | null;
        cameraMotion: string | null;
        transitionType: string | null;
    } | null;
    nextPanel: {
        action: string;
        emotion: string | null;
    } | null;
    currentConfig: {
        duration: number | null;
        cameraMotion: string | null;
        cameraAngle: string | null;
        transitionType: string | null;
        rhythmTag: string | null;
    } | null;
    durationLocked?: boolean | null;
    soundDesignSpec?: string | null; // Current sound design spec
    // Extension and scene relationship fields
    previousPanelId: string | null;  // Continuation relationship
    chainType: PanelChainType | null;
    isSceneStart: boolean;           // Is first panel in scene
    isSceneEnd: boolean;             // Is last panel in scene
    isExtension: boolean;            // Is in continuation chain
    chainContext?: any;              // Full chain context (ContinuationChainContext)
}

/**
 * Result of panel analysis (combining visual and dialogue analysis)
 */
export interface PanelAnalysisResult {
    panel: PanelAnalysisInput;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    visualVideoResult: any | null; // Using any to match the complex return type from analyzeImageForVideoParams
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    visualAudioResult: any | null; // Using any to match the complex return type from analyzeImageForAudioParams
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dialogueAnalysisResult: any | null; // Using any to match the complex return type from analyzeDialogueForVoiceParams
    visualEnrichment?: PanelEnrichment | null;
}
