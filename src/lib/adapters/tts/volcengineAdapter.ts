/**
 * Volcengine TTS Adapter
 * 火山引擎豆包语音合成大模型适配器
 * 
 * API Reference: https://www.volcengine.com/docs/6561/1257584
 * Uses V3 HTTP unidirectional API for TTS 2.0 support
 */

import { uuidv4Async } from "@/lib/utils/uuid";
import type { TTSAdapter, TTSRequest, TTSResult, TTSVoice } from "./types";
import { VOLCENGINE_VOICES, DEFAULT_VOLCENGINE_VOICE, getVolcengineVoice } from "./volcengineVoices";
import { sanitizeTextForTTS } from "../../tts/utils";
import { getProvidersConfig } from "@/lib/config/server";

/**
 * Volcengine TTS API response
 */
interface VolcengineResponse {
    reqid: string;
    code: number;
    message: string;
    sequence: number;
    data: string;  // base64 encoded audio
    addition?: {
        duration?: string;
        frontend?: string;
    };
}

/**
 * Volcengine TTS Adapter implementation
 */
export class VolcengineAdapter implements TTSAdapter {
    engine = "volcengine" as const;

    private appId: string;
    private token: string;
    private cluster: string;

    constructor() {
        this.appId = process.env.VOLCENGINE_TTS_APPID || "";
        this.token = process.env.VOLCENGINE_TTS_TOKEN || "";
        
        // Lazy-load default cluster from config if env var not set
        const defaultCluster = process.env.VOLCENGINE_TTS_CLUSTER;
        if (defaultCluster) {
            this.cluster = defaultCluster;
        } else {
            // Lazy access to config only when needed (in constructor, but only if env var missing)
            try {
                const config = getProvidersConfig().volcengine.tts;
                this.cluster = config.default_cluster;
            } catch (_error) {
                // Fallback if config not available
                console.warn("[Volcengine TTS] Could not load config, using default cluster");
                this.cluster = "default";
            }
        }

        if (!this.appId || !this.token) {
            console.warn("[Volcengine TTS] Missing credentials. Set VOLCENGINE_TTS_APPID and VOLCENGINE_TTS_TOKEN environment variables.");
        }
    }

    /**
     * Get Volcengine TTS API URL from config (lazy-loaded)
     */
    private getApiUrl(): string {
        try {
            const config = getProvidersConfig().volcengine.tts;
            return config.api_url;
        } catch (_error) {
            throw new Error("[Volcengine TTS] Failed to load API URL from config. This adapter requires server-side configuration.");
        }
    }

    /**
     * Generate speech from text
     */
    async generateSpeech(request: TTSRequest): Promise<TTSResult> {
        // Resolve voice type from voice ID
        const voice = getVolcengineVoice(request.voiceId);
        const voiceType = voice?.voiceType || this.resolveVoiceType(request.voiceId);

        // Pre-processing: Strip character name prefix (e.g. "Arthur: Hello")
        // This allows we to store attribution in the text but not have it read aloud
        const textToSpeak = sanitizeTextForTTS(request.text);

        // Build request payload according to API docs
        const payload = {
            app: {
                appid: this.appId,
                token: "access_token",  // Fake token as per docs, real auth is in header
                cluster: this.cluster,
            },
            user: {
                uid: "storia-tts",
            },
            audio: {
                voice_type: voiceType,
                encoding: "mp3",
                speed_ratio: request.speed || 1.0,
                loudness_ratio: request.volume || 1.0,
            },
            request: {
                reqid: await uuidv4Async(),
                text: textToSpeak,
                text_type: "plain",
                operation: "query",
            },
        };

        console.log(`[Volcengine TTS] Config: cluster=${this.cluster}, appId=${this.appId.substring(0, 4)}****, token=${this.token.substring(0, 8)}****`);
        console.log(`[Volcengine TTS] Generating speech: voiceType=${voiceType}, textLength=${textToSpeak.length}`);

        try {
            const apiUrl = this.getApiUrl();
            const response = await fetch(apiUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer;${this.token}`,
                },
                body: JSON.stringify(payload),
            });

            // Try to parse response body even on error (API returns JSON error details)
            let data: VolcengineResponse;
            try {
                data = await response.json();
            } catch {
                // If we can't parse JSON, throw the HTTP error
                throw new Error(`HTTP ${response.status}: ${response.statusText} (无法解析响应)`);
            }

            if (!response.ok) {
                console.error("[Volcengine TTS] HTTP Error:", {
                    status: response.status,
                    statusText: response.statusText,
                    code: data.code,
                    message: data.message,
                    reqid: data.reqid,
                });
                throw new Error(`HTTP ${response.status}: ${data.message || response.statusText} (code: ${data.code}, reqid: ${data.reqid})`);
            }

            // Check response code (3000 = success)
            if (data.code !== 3000) {
                console.error("[Volcengine TTS] API Error:", {
                    code: data.code,
                    message: data.message,
                    reqid: data.reqid,
                });
                throw new Error(`Volcengine TTS error [${data.code}]: ${data.message}`);
            }

            // Decode base64 audio data
            const audioData = Buffer.from(data.data, "base64");
            const duration = data.addition?.duration ? parseInt(data.addition.duration) : undefined;

            console.log(`[Volcengine TTS] Success: audioSize=${audioData.length}bytes, duration=${duration}ms`);

            return {
                audioData,
                duration,
                format: "mp3",
            };
        } catch (error) {
            console.error("[Volcengine TTS] Error:", error);
            throw error;
        }
    }

    /**
     * Get available voices
     */
    getAvailableVoices(): TTSVoice[] {
        return VOLCENGINE_VOICES;
    }

    /**
     * Check if voice is available
     */
    isVoiceAvailable(voiceId: string): boolean {
        return VOLCENGINE_VOICES.some(v => v.id === voiceId) ||
            VOLCENGINE_VOICES.some(v => v.voiceType === voiceId);
    }

    /**
     * Resolve voice type from various input formats
     * Supports: voice ID (vc_male_young), voice type (BV700_streaming), or returns default
     */
    private resolveVoiceType(input: string): string {
        // If it's already a voiceType format (BVxxx or zh_xxx_bigtts), return as-is
        if (input.startsWith("BV") || input.includes("_bigtts")) {
            return input;
        }

        // Try to find by voice ID
        const voice = VOLCENGINE_VOICES.find(v => v.id === input);
        if (voice?.voiceType) {
            return voice.voiceType;
        }

        // Default voice
        const defaultVoice = getVolcengineVoice(DEFAULT_VOLCENGINE_VOICE);
        return defaultVoice?.voiceType || "BV700_streaming";
    }
}

/**
 * Check if Volcengine TTS is configured
 */
export function isVolcengineConfigured(): boolean {
    return !!(process.env.VOLCENGINE_TTS_APPID && process.env.VOLCENGINE_TTS_TOKEN);
}
