/**
 * Narration Recommendation
 * Intelligently recommends voice parameters for narration (narrator/storyteller)
 * Narration should be distinct from character dialogue: objective, clear, stable
 */

import { VoiceConfig } from '@/types/project';
import { VoiceId, DEFAULT_VOICE } from './voiceConstants';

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
 * Recommend voiceName for narration based on project style
 * Default: neutral voice (Puck)
 */
export function recommendNarrationVoiceName(
    projectStyle?: string | null,
    comicMode?: string | null
): VoiceId {
    // Epic or action style → male voice (more authoritative)
    if (projectStyle?.toLowerCase().includes('epic') || 
        projectStyle?.toLowerCase().includes('史诗') ||
        comicMode === 'action') {
        return 'Puck';
    }
    
    // Warm or gentle style → female voice (more gentle)
    if (projectStyle?.toLowerCase().includes('warm') || 
        projectStyle?.toLowerCase().includes('温馨') ||
        projectStyle?.toLowerCase().includes('gentle')) {
        return 'Kore';
    }
    
    // Default: neutral male voice
    return DEFAULT_VOICE;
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
 * @param projectStyle - Optional project style (epic, warm, etc.)
 * @param comicMode - Optional comic mode (action, normal)
 * @param narrationStyle - Optional narration style (objective, dramatic, warm, epic)
 * @returns Recommended voice config for narration
 */
export function recommendNarrationVoiceConfig(
    projectStyle?: string | null,
    comicMode?: string | null,
    narrationStyle?: NarrationStyle
): VoiceConfig {
    const style = narrationStyle || 'objective';
    
    return {
        voiceId: recommendNarrationVoiceName(projectStyle, comicMode),
        timbre: recommendNarrationTimbre(),
        speed: recommendNarrationSpeed(style),
        emotionVariation: false, // Narration should be stable and objective
        speechHabits: recommendNarrationSpeechHabits(style),
    };
}

