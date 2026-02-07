/**
 * MiniMax AI Provider
 * 
 * Supports MiniMax TTS (Text-to-Audio) API
 * https://platform.minimaxi.com
 */

import type {
    MinimaxTTSRequest,
    MinimaxTTSResponse,
    MinimaxTTSConfig,
    MinimaxSynthesizeSpeechParams,
    MinimaxSynthesizeSpeechResponse,
} from "./types";
import { DEFAULT_MINIMAX_CONFIG } from "./types";

export class MinimaxProvider {
    id = "minimax";
    private apiKey: string;
    private ttsConfig: MinimaxTTSConfig;

    constructor(apiKey?: string) {
        this.apiKey = apiKey || process.env.MINIMAX_API_KEY || "";

        // Load configuration from providers.yaml with fallback to defaults
        try {
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            const { getProvidersConfig } = require("@/lib/config/server");
            const providersConfig = getProvidersConfig();
            this.ttsConfig = {
                ...DEFAULT_MINIMAX_CONFIG,
                ...providersConfig.minimax?.tts,
            };
        } catch (error) {
            console.warn("[MinimaxProvider] Failed to load config, using defaults:", error);
            this.ttsConfig = { ...DEFAULT_MINIMAX_CONFIG };
        }
    }

    // ========================================================================
    // Text-to-Speech
    // ========================================================================

    /**
     * Synthesize speech using MiniMax TTS API
     */
    async synthesizeSpeech(params: MinimaxSynthesizeSpeechParams): Promise<MinimaxSynthesizeSpeechResponse> {
        if (!this.apiKey) {
            throw new Error(
                "[MinimaxProvider] API key required. Set MINIMAX_API_KEY environment variable."
            );
        }

        const format = params.format || this.ttsConfig.default_format;

        const requestBody: MinimaxTTSRequest = {
            model: params.model,
            text: params.text,
            stream: false,
            voice_setting: {
                voice_id: params.voice,
                speed: params.speed,
                vol: params.volume,
                pitch: params.pitch,
                emotion: params.emotion as MinimaxTTSRequest["voice_setting"]["emotion"],
            },
            audio_setting: {
                sample_rate: this.ttsConfig.default_sample_rate,
                bitrate: this.ttsConfig.default_bitrate,
                format: format,
                channel: 1,
            },
            subtitle_enable: false,
            output_format: "hex",
        };

        const startTime = Date.now();

        try {
            const controller = new AbortController();
            const timeout = setTimeout(
                () => controller.abort(),
                this.ttsConfig.timeout_ms || DEFAULT_MINIMAX_CONFIG.timeout_ms
            );

            const response = await fetch(this.ttsConfig.api_url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${this.apiKey}`,
                },
                body: JSON.stringify(requestBody),
                signal: controller.signal,
            });

            clearTimeout(timeout);

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(
                    `[MinimaxProvider] API request failed (${response.status}): ${errorText}\n` +
                    `Voice: ${params.voice}, TextLength: ${params.text.length}`
                );
            }

            const data: MinimaxTTSResponse = await response.json();

            // Check API response status
            if (data.base_resp.status_code !== 0) {
                throw new Error(
                    `[MinimaxProvider] API error (${data.base_resp.status_code}): ${data.base_resp.status_msg}`
                );
            }

            // Check if synthesis is complete (status: 2)
            if (data.data.status !== 2) {
                throw new Error(
                    `[MinimaxProvider] Audio synthesis incomplete (status: ${data.data.status})`
                );
            }

            // Decode hex-encoded audio data
            const hexAudio = data.data.audio;
            const buffer = Buffer.from(hexAudio, "hex");

            const duration = Date.now() - startTime;
            console.log(
                `[MinimaxProvider] Synthesis successful: ` +
                `audioSize=${buffer.length}bytes, apiDuration=${duration}ms, ` +
                `voice=${params.voice}`
            );

            return {
                audio: buffer,
                format: format,
                duration: data.extra_info?.audio_length,
            };
        } catch (error) {
            const duration = Date.now() - startTime;
            if ((error as Error).name === "AbortError") {
                throw new Error(
                    `[MinimaxProvider] Request timeout after ${duration}ms. ` +
                    `Consider increasing timeout_ms in config.`
                );
            }
            console.error(`[MinimaxProvider] Synthesis failed after ${duration}ms:`, error);
            throw error;
        }
    }
}
