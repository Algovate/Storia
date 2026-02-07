/**
 * MiniMax TTS Adapter
 * 
 * Integrates MiniMax TTS API into the unified TTS adapter system
 */

import type { TTSAdapter, TTSRequest, TTSResult, TTSVoice } from "./types";
import { MINIMAX_VOICES, getMinimaxVoice } from "./minimaxVoices";
import { MinimaxProvider } from "../../ai/providers/minimax";
import { sanitizeTextForTTS } from "../../tts/utils";

/**
 * MiniMax TTS Adapter implementation
 */
export class MinimaxAdapter implements TTSAdapter {
    engine = "minimax" as const;
    private provider: MinimaxProvider;
    private modelName: string;

    constructor() {
        this.provider = new MinimaxProvider();

        // Load default model from config
        try {
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            const { getProvidersConfig } = require("@/lib/config/server");
            const providersConfig = getProvidersConfig();
            this.modelName = providersConfig.minimax?.tts?.default_model || "speech-2.8-hd";
        } catch {
            this.modelName = "speech-2.8-hd";
        }
    }

    /**
     * Generate speech from text using MiniMax TTS
     */
    async generateSpeech(request: TTSRequest): Promise<TTSResult> {
        // Resolve voice from voice ID
        const voice = getMinimaxVoice(request.voiceId);
        const voiceId = voice?.id || request.voiceId;

        // Sanitize text
        const textToSpeak = sanitizeTextForTTS(request.text);

        // Load config for defaults
        let configDefaults = { speed: 1.0, pitch: 0, volume: 1.0 };
        try {
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            const { getProvidersConfig } = require("@/lib/config/server");
            const providersConfig = getProvidersConfig();
            const ttsConfig = providersConfig.minimax?.tts;
            if (ttsConfig) {
                configDefaults = {
                    speed: ttsConfig.default_speed ?? 1.0,
                    pitch: ttsConfig.default_pitch ?? 0,
                    volume: ttsConfig.default_volume ?? 1.0,
                };
            }
        } catch {
            // Use defaults
        }

        console.log(
            `[MiniMax TTS] Generating speech: voice=${voiceId}, ` +
            `textLength=${textToSpeak.length}, emotion=${request.emotion || "none"}`
        );

        try {
            const startTime = Date.now();

            // Call MinimaxProvider.synthesizeSpeech
            const result = await this.provider.synthesizeSpeech({
                model: this.modelName,
                text: textToSpeak,
                voice: voiceId,
                format: "mp3",
                speed: request.speed ?? configDefaults.speed,
                pitch: request.pitch ?? configDefaults.pitch,
                volume: request.volume ?? configDefaults.volume,
                emotion: request.emotion,
            });

            const duration = Date.now() - startTime;

            console.log(
                `[MiniMax TTS] Success: audioSize=${result.audio.length}bytes, ` +
                `duration=${duration}ms`
            );

            return {
                audioData: result.audio,
                duration: result.duration,
                format: result.format as "mp3" | "pcm" | "wav",
            };
        } catch (error) {
            console.error("[MiniMax TTS] Error:", error);
            throw error;
        }
    }

    /**
     * Get available voices
     */
    getAvailableVoices(): TTSVoice[] {
        return MINIMAX_VOICES;
    }

    /**
     * Check if voice is available
     */
    isVoiceAvailable(voiceId: string): boolean {
        return MINIMAX_VOICES.some(v => v.id === voiceId);
    }
}

/**
 * Check if MiniMax TTS is configured
 */
export function isMinimaxConfigured(): boolean {
    return !!process.env.MINIMAX_API_KEY;
}
