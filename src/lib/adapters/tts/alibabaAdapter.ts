/**
 * Alibaba TTS Adapter
 * Qwen3-TTS-Flash 语音合成适配器
 * 
 * Integrates Alibaba's Qwen3-TTS-Flash into the unified TTS adapter system
 */

import type { TTSAdapter, TTSRequest, TTSResult, TTSVoice } from "./types";
import { ALIBABA_VOICES, getAlibabaVoice } from "./alibabaVoices";
import { AlibabaProvider } from "../../ai/providers/alibaba";
import { sanitizeTextForTTS } from "../../tts/utils";

/**
 * Alibaba TTS Adapter implementation
 */
export class AlibabaAdapter implements TTSAdapter {
    engine = "alibaba" as const;
    private provider: AlibabaProvider;
    private modelName: string;

    constructor() {
        this.provider = new AlibabaProvider();

        // Load default model from config
        try {
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            const { getProvidersConfig } = require("@/lib/config/server");
            const providersConfig = getProvidersConfig();
            this.modelName = providersConfig.alibaba?.tts?.default_model || "qwen3-tts-flash";
        } catch {
            this.modelName = "qwen3-tts-flash";
        }
    }

    /**
     * Generate speech from text using Qwen3-TTS-Flash
     */
    async generateSpeech(request: TTSRequest): Promise<TTSResult> {
        // Resolve voice from voice ID
        const voice = getAlibabaVoice(request.voiceId);
        const voiceType = voice?.voiceType || this.resolveVoiceType(request.voiceId);

        // Sanitize text
        const textToSpeak = sanitizeTextForTTS(request.text);

        console.log(`[Alibaba TTS] Generating speech: voice=${voiceType}, textLength=${textToSpeak.length}`);

        try {
            const startTime = Date.now();

            // Call AlibabaProvider.synthesizeSpeech
            const result = await this.provider.synthesizeSpeech({
                model: this.modelName,
                text: textToSpeak,
                voice: voiceType,
                format: "mp3",
                speed: request.speed,
                pitch: request.pitch,
                volume: request.volume,
            });

            const duration = Date.now() - startTime;

            console.log(`[Alibaba TTS] Success: audioSize=${result.audio.length}bytes, duration=${duration}ms`);

            return {
                audioData: result.audio,
                duration: duration,
                format: result.format as "mp3" | "pcm" | "wav",
            };
        } catch (error) {
            console.error("[Alibaba TTS] Error:", error);
            throw error;
        }
    }

    /**
     * Get available voices
     */
    getAvailableVoices(): TTSVoice[] {
        return ALIBABA_VOICES;
    }

    /**
     * Check if voice is available
     */
    isVoiceAvailable(voiceId: string): boolean {
        return ALIBABA_VOICES.some(v => v.id === voiceId) ||
            ALIBABA_VOICES.some(v => v.voiceType === voiceId);
    }

    /**
     * Resolve voice type from voice ID or type
     */
    private resolveVoiceType(input: string): string {
        const voice = getAlibabaVoice(input);
        return voice?.voiceType || "zhixiaobai";
    }
}

/**
 * Check if Alibaba TTS is configured
 */
export function isAlibabaConfigured(): boolean {
    return !!process.env.ALIBABA_API_KEY;
}
