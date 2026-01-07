/**
 * Voice Constants
 * Voice-related constants and types that can be used in both client and server code
 * Separated from audio.ts to avoid importing Node.js modules in client code
 */

/**
 * Available Google Gemini Voices
 */
export const VOICES = [
    { id: "Puck", name: "Puck", gender: "male" },   // Was Alloy
    { id: "Charon", name: "Charon", gender: "male" }, // Was Echo
    { id: "Kore", name: "Kore", gender: "female" },  // Was Fable
    { id: "Fenrir", name: "Fenrir", gender: "male" }, // Was Onyx
    { id: "Aoede", name: "Aoede", gender: "female" }, // Was Nova
] as const;

export type VoiceId = typeof VOICES[number]["id"];

/**
 * Type guard to check if a string is a valid Gemini VoiceId
 * @param voiceId The voice ID to validate
 * @returns true if the voice ID is a valid Gemini voice, with type narrowing
 */
export function isValidVoiceId(voiceId: string): voiceId is VoiceId {
    return VOICES.some(v => v.id === voiceId);
}

/**
 * Mapping from legacy voice IDs to new Google Gemini voices
 */
export const VOICE_MAPPING: Record<string, string> = {
    "alloy": "Puck",
    "echo": "Charon",
    "fable": "Kore",
    "onyx": "Fenrir",
    "nova": "Aoede",
    "shimmer": "Kore",
};

export const DEFAULT_VOICE: VoiceId = "Puck";

