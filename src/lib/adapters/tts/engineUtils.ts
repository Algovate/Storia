/**
 * TTS Engine Utilities (Client-Safe)
 * 
 * This module provides engine-aware voice selection utilities that can be safely
 * imported in both client and server code. It contains no server-side dependencies.
 */

import type { TTSEngine } from '@/hooks/useTTSEngine';
import { DEFAULT_MINIMAX_VOICE } from './minimaxVoices';
import { DEFAULT_VOLCENGINE_VOICE } from './volcengineVoices';

// Gemini default voice (to avoid importing server-side geminiVoices module)
const DEFAULT_GEMINI_VOICE = 'Puck';

/**
 * Get default voice ID for a given TTS engine
 * This is a client-safe version that doesn't import server adapters
 */
export function getDefaultVoiceForEngine(engine?: TTSEngine): string {
    switch (engine) {
        case 'minimax':
            return DEFAULT_MINIMAX_VOICE;
        case 'volcengine':
            return DEFAULT_VOLCENGINE_VOICE;
        case 'gemini':
            return DEFAULT_GEMINI_VOICE;
        default:
            return DEFAULT_MINIMAX_VOICE; // Default to minimax
    }
}

/**
 * Get female voice ID for a given TTS engine (for warm narration)
 */
export function getFemaleVoiceForEngine(engine?: TTSEngine): string {
    switch (engine) {
        case 'minimax':
            return 'female-yujie'; // Mature female
        case 'volcengine':
            return 'vc_zhixingnvsheng';
        case 'gemini':
            return 'Kore'; // Gemini female
        default:
            return 'female-yujie';
    }
}

/**
 * Get male voice ID for a given TTS engine (for epic narration)
 */
export function getMaleVoiceForEngine(engine?: TTSEngine): string {
    switch (engine) {
        case 'minimax':
            return 'Chinese (Mandarin)_Reliable_Executive';
        case 'volcengine':
            return 'vc_shenyeboke_emo';
        case 'gemini':
            return 'Puck'; // Gemini male
        default:
            return 'Chinese (Mandarin)_Reliable_Executive';
    }
}
