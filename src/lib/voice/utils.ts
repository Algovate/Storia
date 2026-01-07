import { VOICES } from "@/lib/voice/constants";
import { VOLCENGINE_VOICES } from "@/lib/ttsAdapters";

/**
 * Validates if a voice ID exists in either the Gemini voices list or the Volcengine voices list.
 * @param voiceId The voice ID to validate.
 * @returns true if the voice ID is valid, false otherwise.
 */
export function isValidVoiceId(voiceId: string): boolean {
    return VOICES.some(v => v.id === voiceId) ||
        VOLCENGINE_VOICES.some(v => v.id === voiceId);
}
