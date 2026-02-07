import { isValidVoiceId, VOICES, VOICE_MAPPING, DEFAULT_VOICE } from "@/lib/voice/constants";
import { VOLCENGINE_VOICES, ALIBABA_VOICES, MINIMAX_VOICES } from "@/lib/adapters/tts";

/**
 * Validates if a voice ID exists in any supported TTS engine (Gemini, Volcengine, Alibaba, MiniMax)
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
    if (VOLCENGINE_VOICES.some(v => v.id === voiceId)) {
        return true;
    }
    // Check Alibaba voices
    if (ALIBABA_VOICES.some(v => v.id === voiceId || v.voiceType === voiceId)) {
        return true;
    }
    // Check MiniMax voices
    return MINIMAX_VOICES.some(v => v.id === voiceId);
}

/**
 * Resolve voice ID to a valid Gemini voice ID, handling legacy mappings and validation.
 * Volcengine voices (starting with vc_ or containing _bigtts) will be mapped to default.
 */
export function resolveGeminiVoiceId(voiceId: string): string {
    // Check legacy mappings first
    const mapped = VOICE_MAPPING[voiceId] || voiceId;

    // For Gemini TTS, we need a valid Gemini voice name
    // Volcengine voices (vc_xxx, BVxxx, xxx_bigtts) should fallback to default
    if (mapped.startsWith('vc_') || mapped.startsWith('BV') || mapped.includes('_bigtts')) {
        return DEFAULT_VOICE;
    }

    // Validate it's a proper Gemini voice (case-insensitive check)
    const geminiVoice = VOICES.find(v => v.id.toLowerCase() === mapped.toLowerCase());
    if (geminiVoice) {
        return geminiVoice.id;
    }

    return DEFAULT_VOICE;
}
