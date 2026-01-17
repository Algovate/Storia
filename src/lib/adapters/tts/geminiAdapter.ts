/**
 * Gemini TTS Adapter
 * Google Gemini AI Text-to-Speech 适配器
 * 
 * Extracts existing Gemini TTS logic into adapter pattern
 */

import fs from "fs";
import path from "path";
import ffmpeg from "fluent-ffmpeg";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";
import { Readable } from "stream";
import { GenerateContentConfig } from "@google/genai";
import { genAI } from "../../ai/config";
import { getEffectiveModel } from "@/lib/config/server";
import { resolveModelProvider } from "@/lib/ai/modelRegistry";
import type { TTSAdapter, TTSRequest, TTSResult, TTSVoice } from "./types";
import { VOICES, DEFAULT_VOICE, VOICE_MAPPING, isValidVoiceId } from "../../voice/constants";
import { buildTTSPrompt } from "../../tts/promptBuilder";
import type { VoiceConfig } from "@/types/episode";
import { sanitizeTextForTTS } from "../../tts/utils";

// Set ffmpeg path
ffmpeg.setFfmpegPath(ffmpegInstaller.path);

/**
 * Single speaker speech configuration for Gemini
 */
interface GeminiSpeechConfig {
    voiceConfig: {
        prebuiltVoiceConfig: {
            voiceName: string;
        };
    };
}

/**
 * Gemini TTS Adapter implementation
 */
export class GeminiAdapter implements TTSAdapter {
    engine = "gemini" as const;

    /**
     * Generate speech from text using Gemini TTS
     */
    async generateSpeech(request: TTSRequest): Promise<TTSResult> {
        // Resolve voice ID
        const voiceName = this.resolveVoiceId(request.voiceId);

        // Build voice config
        const voiceConfig: VoiceConfig = {
            voiceId: voiceName,
        };

        // Map speed to voiceConfig
        if (request.speed !== undefined && request.speed !== 1.0) {
            voiceConfig.speed = request.speed > 1.0 ? "fast" : request.speed < 1.0 ? "slow" : "normal";
        }

        // Pre-processing: Strip character name prefix (e.g. "Arthur: Hello")
        const textToSpeak = sanitizeTextForTTS(request.text);

        // Build prompt with style instructions
        const promptText = buildTTSPrompt(
            voiceConfig,
            textToSpeak,
            request.emotion,
            null,  // character
            null,  // sceneMood
            false  // isNarration
        );

        // Build speech config
        const speechConfig: GeminiSpeechConfig = {
            voiceConfig: {
                prebuiltVoiceConfig: {
                    voiceName,
                },
            },
        };

        console.log(`[Gemini TTS] Generating speech: voice=${voiceName}, textLength=${textToSpeak.length}`);

        try {
            const config: GenerateContentConfig & { speechConfig: GeminiSpeechConfig } = {
                responseModalities: ["Audio"],
                speechConfig,
            };

            // Use configured model if it's a Gemini model, otherwise fallback to default
            // This handles case where "tts" config is set to "doubao-tts" (Volcengine)
            const configuredModel = getEffectiveModel("tts");
            let model: string;
            if (configuredModel && configuredModel.includes("gemini")) {
                // Resolve the actual model ID from configuration
                const resolved = resolveModelProvider(configuredModel);
                model = resolved.realModelId;
            } else {
                // Fallback: use gemini-2-5-flash-tts from config
                const resolved = resolveModelProvider("gemini-2-5-flash-tts");
                model = resolved.realModelId;
            }

            const response = await genAI.models.generateContent({
                model,
                contents: [{ role: "user", parts: [{ text: promptText }] }],
                config,
            });

            // Extract audio data from response
            const audioData = this.extractAudioData(response);
            if (!audioData) {
                const candidate = response.candidates?.[0];
                const finishReason = candidate?.finishReason;

                console.error("[Gemini TTS] No audio data in response", { finishReason });

                if (finishReason === "SAFETY") {
                    throw new Error("语音生成失败：内容触发了安全过滤器");
                } else if (finishReason === "OTHER") {
                    throw new Error("语音生成失败：AI模型拒绝处理该内容");
                } else {
                    throw new Error(`语音生成失败：无音频数据 (原因: ${finishReason || "Unknown"})`);
                }
            }

            // Gemini returns raw PCM, we need to convert to MP3
            const durationMs = Math.round((audioData.length / 2 / 24000) * 1000);
            const mp3Data = await this.convertPCMToMP3(audioData);

            console.log(`[Gemini TTS] Success: audioSize=${mp3Data.length}bytes`);

            return {
                audioData: mp3Data,
                duration: durationMs,
                format: "mp3",
            };
        } catch (error) {
            console.error("[Gemini TTS] Error:", error);
            throw error;
        }
    }

    /**
     * Get available voices
     */
    getAvailableVoices(): TTSVoice[] {
        return VOICES.map(v => ({
            id: v.id,
            name: v.name,
            gender: v.gender,
            language: "en-US",
            engine: "gemini" as const,
        }));
    }

    /**
     * Check if voice is available
     */
    isVoiceAvailable(voiceId: string): boolean {
        return VOICES.some(v => v.id === voiceId);
    }

    /**
     * Resolve voice ID, handling legacy mappings and validation
     */
    private resolveVoiceId(voiceId: string): string {
        const mapped = VOICE_MAPPING[voiceId] || voiceId;
        if (isValidVoiceId(mapped)) {
            return mapped;
        }
        return DEFAULT_VOICE;
    }

    /**
     * Extract audio data from Gemini API response
     */
    private extractAudioData(response: {
        candidates?: Array<{
            content?: {
                parts?: Array<{
                    inlineData?: {
                        data?: string;
                    };
                }>;
            };
        }>;
    }): Buffer | null {
        if (!response.candidates?.[0]?.content?.parts) {
            return null;
        }

        for (const part of response.candidates[0].content.parts) {
            if (part.inlineData?.data) {
                return Buffer.from(part.inlineData.data, "base64");
            }
        }

        return null;
    }

    /**
     * Convert raw PCM audio to MP3 using ffmpeg
     */
    private convertPCMToMP3(pcmData: Buffer): Promise<Buffer> {
        return new Promise<Buffer>((resolve, reject) => {
            const inputStream = Readable.from(pcmData);

            // Create a temporary file for output since ffmpeg needs a file path
            const tempPath = path.join(process.cwd(), "tmp", `gemini_tts_${Date.now()}.mp3`);
            const tempDir = path.dirname(tempPath);

            if (!fs.existsSync(tempDir)) {
                fs.mkdirSync(tempDir, { recursive: true });
            }

            ffmpeg(inputStream)
                .inputFormat("s16le")
                .inputOptions(["-ac 1", "-ar 24000"])
                .audioCodec("libmp3lame")
                .format("mp3")
                .on("error", (err) => {
                    console.error("FFmpeg conversion error:", err.message);
                    reject(err);
                })
                .on("end", () => {
                    // Read the output file
                    try {
                        const mp3Data = fs.readFileSync(tempPath);
                        // Clean up temp file
                        fs.unlinkSync(tempPath);
                        resolve(mp3Data);
                    } catch (err) {
                        reject(err);
                    }
                })
                .save(tempPath);
        });
    }
}

/**
 * Check if Gemini TTS is configured
 */
export function isGeminiConfigured(): boolean {
    return !!process.env.LLM_API_KEY;
}
