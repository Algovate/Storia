/**
 * Narration Recommendation
 * Intelligently recommends voice parameters for narration (narrator/storyteller)
 * Narration should be distinct from character dialogue: objective, clear, stable
 */

import { VoiceConfig } from "@/types/episode";
import { VoiceId, DEFAULT_VOICE } from './constants';
import {
    getDefaultVoiceForEngine,
    getFemaleVoiceForEngine,
    getMaleVoiceForEngine
} from '@/lib/adapters/tts/engineUtils'; // Client-safe utils
import type { TTSEngine } from '@/hooks/useTTSEngine';

// ============================================================================
// Constants - Narration Styles
// ============================================================================

/**
 * Narration style types
 */
export type NarrationStyle = 'objective' | 'dramatic' | 'warm' | 'epic';

/**
 * Narration style descriptions for prompts
 */
const NARRATION_STYLE_PROMPTS: Record<NarrationStyle, string> = {
    objective: 'speak clearly and objectively, with a neutral tone',
    dramatic: 'speak dramatically and with emphasis',
    warm: 'speak warmly and gently',
    epic: 'speak with grandeur and authority',
};

// ============================================================================
// Recommendation Functions
// ============================================================================

/**
 * Recommend voiceName for narration based on episode style
 * Now engine-aware: returns appropriate voice ID for the current TTS engine
 */
export function recommendNarrationVoiceName(
    styleDetail?: string | null,
    stylePreset?: string | null,
    ttsEngine?: TTSEngine
): string {
    // Epic or action style → male voice (more authoritative)
    if (styleDetail?.toLowerCase().includes('epic') ||
        styleDetail?.toLowerCase().includes('史诗') ||
        stylePreset === 'action') {
        return getMaleVoiceForEngine(ttsEngine);
    }

    // Warm or gentle style → female voice (more gentle)
    if (styleDetail?.toLowerCase().includes('warm') ||
        styleDetail?.toLowerCase().includes('温馨') ||
        styleDetail?.toLowerCase().includes('gentle')) {
        return getFemaleVoiceForEngine(ttsEngine);
    }

    // Default: use engine-specific default voice
    return getDefaultVoiceForEngine(ttsEngine || 'minimax');
}

/**
 * Recommend timbre for narration
 * Narration typically uses thick voice for authority and clarity
 */
export function recommendNarrationTimbre(): 'thick' {
    return 'thick'; // Always thick for narration (authoritative, clear)
}

/**
 * Recommend speed for narration
 * Narration typically uses normal or slow speed for clarity
 */
export function recommendNarrationSpeed(style?: NarrationStyle): 'slow' | 'normal' {
    // Dramatic or epic style might be slightly slower
    if (style === 'dramatic' || style === 'epic') {
        return 'slow';
    }
    // Default: normal pace for clarity
    return 'normal';
}

/**
 * Recommend speech habits for narration
 */
export function recommendNarrationSpeechHabits(style?: NarrationStyle): string {
    const baseHabit = 'speaks clearly and objectively, with a neutral tone';

    if (!style) {
        return baseHabit;
    }

    return NARRATION_STYLE_PROMPTS[style] || baseHabit;
}

/**
 * Recommend complete voice config for narration
 * 
 * @param styleDetail - Optional style detail (epic, warm, etc.)
 * @param stylePreset - Optional style preset (action, etc.)
 * @param narrationStyle - Optional narration style (objective, dramatic, warm, epic)
 * @param ttsEngine - The TTS engine being used (minimax, volcengine, gemini)
 * @returns Recommended voice config for narration
 */
export function recommendNarrationVoiceConfig(
    styleDetail?: string | null,
    stylePreset?: string | null,
    narrationStyle?: NarrationStyle,
    ttsEngine?: TTSEngine
): VoiceConfig {
    const style = narrationStyle || 'objective';

    return {
        voiceId: recommendNarrationVoiceName(styleDetail, stylePreset, ttsEngine),
        timbre: recommendNarrationTimbre(),
        speed: recommendNarrationSpeed(style),
        emotionVariation: false, // Narration should be stable and objective
        speechHabits: recommendNarrationSpeechHabits(style),
    };
}
