import { isValidVoiceId } from "@/lib/voice/constants";
import { VOLCENGINE_VOICES } from "@/lib/ttsAdapters";

/**
 * Validates if a voice ID exists in either the Gemini voices list or the Volcengine voices list.
 * This is a comprehensive check that validates against all available TTS engines.
 * 
 * For Gemini-only validation with type narrowing, use `isValidVoiceId` from './constants'.
 * 
 * @param voiceId The voice ID to validate.
 * @returns true if the voice ID is valid in any TTS engine, false otherwise.
 */
export function isValidVoiceIdForAnyEngine(voiceId: string): boolean {
    // Check Gemini voices using the type guard
    if (isValidVoiceId(voiceId)) {
        return true;
    }
    // Check Volcengine voices
    return VOLCENGINE_VOICES.some(v => v.id === voiceId);
}
