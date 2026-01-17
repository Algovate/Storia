/**
 * TTS Adapters Index
 * Factory function and exports for TTS engine abstraction
 */

import type { TTSAdapter, TTSEngine, TTSVoice } from "./types";
import { VolcengineAdapter, isVolcengineConfigured } from "./volcengineAdapter";
import { GeminiAdapter, isGeminiConfigured } from "./geminiAdapter";
import { AlibabaAdapter, isAlibabaConfigured } from "./alibabaAdapter";
import { VOLCENGINE_VOICES, DEFAULT_VOLCENGINE_VOICE } from "./volcengineVoices";
import { VOICES as GEMINI_VOICES, DEFAULT_VOICE as DEFAULT_GEMINI_VOICE } from "../../voice/constants";
import { ALIBABA_VOICES, DEFAULT_ALIBABA_VOICE } from "./alibabaVoices";

// Adapter instances (cached)
let volcengineAdapter: VolcengineAdapter | null = null;
let geminiAdapter: GeminiAdapter | null = null;
let alibabaAdapter: AlibabaAdapter | null = null;

/**
 * Get TTS adapter by engine type
 * Defaults to Volcengine if configured, falls back to Gemini
 */
export function getTTSAdapter(engine: TTSEngine = "volcengine"): TTSAdapter {
    switch (engine) {
        case "volcengine":
            if (!volcengineAdapter) {
                volcengineAdapter = new VolcengineAdapter();
            }
            return volcengineAdapter;
        case "gemini":
            if (!geminiAdapter) {
                geminiAdapter = new GeminiAdapter();
            }
            return geminiAdapter;
        case "alibaba":
            if (!alibabaAdapter) {
                alibabaAdapter = new AlibabaAdapter();
            }
            return alibabaAdapter;
        default:
            // Default to Volcengine
            if (!volcengineAdapter) {
                volcengineAdapter = new VolcengineAdapter();
            }
            return volcengineAdapter;
    }
}

/**
 * Get available voices for a specific TTS engine
 */
export function getVoicesForEngine(engine: TTSEngine): TTSVoice[] {
    switch (engine) {
        case "volcengine":
            return VOLCENGINE_VOICES;
        case "gemini":
            return GEMINI_VOICES.map(v => ({
                id: v.id,
                name: v.name,
                gender: v.gender,
                language: "en-US",
                engine: "gemini" as const,
            }));
        case "alibaba":
            return ALIBABA_VOICES;
        default:
            return VOLCENGINE_VOICES;
    }
}

/**
 * Get default voice ID for a specific TTS engine
 */
export function getDefaultVoiceForEngine(engine: TTSEngine): string {
    switch (engine) {
        case "volcengine":
            return DEFAULT_VOLCENGINE_VOICE;
        case "gemini":
            return DEFAULT_GEMINI_VOICE;
        case "alibaba":
            return DEFAULT_ALIBABA_VOICE;
        default:
            return DEFAULT_VOLCENGINE_VOICE;
    }
}

/**
 * Check if a TTS engine is properly configured
 */
export function isTTSEngineConfigured(engine: TTSEngine): boolean {
    switch (engine) {
        case "volcengine":
            return isVolcengineConfigured();
        case "gemini":
            return isGeminiConfigured();
        case "alibaba":
            return isAlibabaConfigured();
        default:
            return false;
    }
}

/**
 * Get available TTS engines
 */
export function getAvailableTTSEngines(): { engine: TTSEngine; configured: boolean }[] {
    return [
        { engine: "volcengine", configured: isVolcengineConfigured() },
        { engine: "gemini", configured: isGeminiConfigured() },
        { engine: "alibaba", configured: isAlibabaConfigured() },
    ];
}

/**
 * Get best available TTS engine (configured and preferred)
 */
export function getBestAvailableTTSEngine(): TTSEngine {
    // Prefer Volcengine if configured
    if (isVolcengineConfigured()) {
        return "volcengine";
    }
    // Fall back to Gemini
    if (isGeminiConfigured()) {
        return "gemini";
    }
    // Default to Volcengine even if not configured (will show warning later)
    return "volcengine";
}

// Re-export types and voices
export * from "./types";
export { VOLCENGINE_VOICES, DEFAULT_VOLCENGINE_VOICE } from "./volcengineVoices";
export { VolcengineAdapter, isVolcengineConfigured } from "./volcengineAdapter";
export { GeminiAdapter, isGeminiConfigured } from "./geminiAdapter";
export { AlibabaAdapter, isAlibabaConfigured } from "./alibabaAdapter";
