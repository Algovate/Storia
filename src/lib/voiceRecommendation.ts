/**
 * Voice Name Recommendation
 * Automatically recommends voiceName based on character attributes
 * According to Gemini TTS documentation, voiceName is just a base voice,
 * the main voice differentiation comes from natural language prompts
 */

import { Character } from '@/types/project';
import { VOICES, VoiceId } from './voiceConstants';

/**
 * Recommend voiceName based on character gender and ageRange
 * Returns a default voice if attributes are not available
 */
export function recommendVoiceName(character: Character): VoiceId {
    const gender = character.gender?.toLowerCase();

    // Default voices by gender
    const defaultFemaleVoice: VoiceId = 'Kore';
    const defaultMaleVoice: VoiceId = 'Puck';

    // If no gender specified, use default
    if (!gender || gender === 'other') {
        return defaultMaleVoice; // Default to male voice
    }

    // Female voices: Kore, Aoede
    if (gender === 'female') {
        // Could further refine based on ageRange if needed
        // For now, use Kore as default for all females
        return defaultFemaleVoice;
    }

    // Male voices: Puck, Charon, Fenrir
    if (gender === 'male') {
        // Could further refine based on ageRange if needed
        // For now, use Puck as default for all males
        return defaultMaleVoice;
    }

    // Fallback
    return defaultMaleVoice;
}

/**
 * Validate if a voiceId exists in available voices
 */
export function isValidVoiceId(voiceId: string): voiceId is VoiceId {
    return VOICES.some(v => v.id === voiceId);
}

/**
 * Get voiceName for a character, using recommendation if not specified
 */
export function getVoiceNameForCharacter(character: Character): VoiceId {
    // If character has voiceConfig with voiceId, use it
    if (character.voiceConfig?.voiceId) {
        const voiceId = character.voiceConfig.voiceId;
        if (isValidVoiceId(voiceId)) {
            return voiceId;
        }
    }

    // Fallback to legacy voiceId field
    if (character.voiceId && isValidVoiceId(character.voiceId)) {
        return character.voiceId;
    }

    // Auto-recommend based on character attributes
    return recommendVoiceName(character);
}

