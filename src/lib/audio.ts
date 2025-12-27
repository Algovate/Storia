import fs from 'fs';
import path from 'path';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import { Readable } from 'stream';
import { GenerateContentConfig } from '@google/genai';
import { genAI, MODEL_CONFIG } from './geminiConfig';
import { VoiceConfig } from '@/types/project';

// Set ffmpeg path
ffmpeg.setFfmpegPath(ffmpegInstaller.path);

// Map legacy IDs to Google Gemini Voices
export const VOICES = [
    { id: "Puck", name: "Puck", gender: "male" },   // Was Alloy
    { id: "Charon", name: "Charon", gender: "male" }, // Was Echo
    { id: "Kore", name: "Kore", gender: "female" },  // Was Fable
    { id: "Fenrir", name: "Fenrir", gender: "male" }, // Was Onyx
    { id: "Aoede", name: "Aoede", gender: "female" }, // Was Nova
] as const;

export type VoiceId = typeof VOICES[number]["id"];

// Mapping from old IDs (if stored in DB) to new Google voices
const VOICE_MAPPING: Record<string, string> = {
    "alloy": "Puck",
    "echo": "Charon",
    "fable": "Kore",
    "onyx": "Fenrir",
    "nova": "Aoede",
    "shimmer": "Kore",
};

/**
 * Generates speech from text using Gemini AI.
 * 
 * @param text - Text to convert to speech
 * @param voiceConfigOrId - VoiceConfig object or legacy voiceId string
 * @param outputFilename - Output filename for the audio file
 * @param outputDir - Output directory for the audio file
 */
export async function generateSpeech(
    text: string, 
    voiceConfigOrId: VoiceConfig | string, 
    outputFilename: string, 
    outputDir: string
): Promise<string> {
    const fullPath = path.join(process.cwd(), outputDir, outputFilename);
    const audioUrl = `/${path.relative(path.join(process.cwd(), 'public'), fullPath)}`;

    // Extract voiceId from VoiceConfig or use string directly (backward compatibility)
    const voiceId = typeof voiceConfigOrId === 'string' 
        ? voiceConfigOrId 
        : voiceConfigOrId.voiceId;

    // Resolve voice ID (handle legacy or default)
    let selectedVoice = VOICE_MAPPING[voiceId] || voiceId;
    // Verify it exists in our list, else default to Puck
    if (!VOICES.some(v => v.id === selectedVoice)) {
        selectedVoice = "Puck";
    }

    // Note: voiceConfig is available for future use if TTS API supports additional parameters
    // Currently only voiceId (voiceName) is used

    // Create directory if not exists
    if (!fs.existsSync(path.join(process.cwd(), outputDir))) {
        fs.mkdirSync(path.join(process.cwd(), outputDir), { recursive: true });
    }

    interface SpeechConfigType {
        voiceConfig: {
            prebuiltVoiceConfig: {
                voiceName: string;
            };
        };
    }

    try {
        const config: GenerateContentConfig & { speechConfig: SpeechConfigType } = {
            responseModalities: ["Audio"],
            speechConfig: {
                voiceConfig: {
                    prebuiltVoiceConfig: {
                        voiceName: selectedVoice
                    }
                }
            }
        };

        // Note: Gemini TTS API currently only supports voice selection (voiceName)
        // Speed, timbre, and emotion variation are not directly supported by the API
        // These are stored for future use or client-side processing (e.g., speech habits)
        // If the API adds support for these parameters in the future, they can be added here

        const response = await genAI.models.generateContent({
            model: MODEL_CONFIG.tts,
            contents: [{ role: 'user', parts: [{ text }] }],
            config
        });

        // The audio data usually comes in inlineData if responseMimeType was respected
        // or we need to check how the SDK provides it.
        // The audio data usually comes in inlineData if responseMimeType was respected
        // or we need to check how the SDK provides it.
        // For audio/mp3, it might be in candidates[0].content.parts[0].inlineData (base64)

        let audioData: Buffer | undefined;

        if (response.candidates && response.candidates[0].content && response.candidates[0].content.parts) {
            for (const part of response.candidates[0].content.parts) {
                if (part.inlineData && part.inlineData.data) {
                    audioData = Buffer.from(part.inlineData.data, 'base64');
                    break;
                }
            }
        }

        if (!audioData) {
            console.error("No audio data found in Gemini response", JSON.stringify(response, null, 2));
            throw new Error("No audio data found in Gemini response");
        }

        // Convert raw PCM to MP3 using ffmpeg
        // Gemini Text-to-Speech (gemini-2.5-pro-preview-tts) typically returns:
        // Format: Raw PCM, Sample Rate: 24000 Hz, Channels: 1 (Mono), Encoding: Signed 16-bit Little Endian (s16le)
        await new Promise<void>((resolve, reject) => {
            const inputStream = Readable.from(audioData!);

            ffmpeg(inputStream)
                .inputFormat('s16le')
                .inputOptions([
                    '-ac 1',
                    '-ar 24000'
                ])
                .audioCodec('libmp3lame')
                .format('mp3')
                .on('error', (err) => {
                    console.error('An error occurred during audio conversion: ' + err.message);
                    reject(err);
                })
                .on('end', () => {
                    resolve();
                })
                .save(fullPath);
        });

        return audioUrl;

    } catch (error) {
        console.error("Gemini TTS Error:", error);
        throw error;
    }
}

export async function checkAudioService(): Promise<boolean> {
    return !!process.env.LLM_API_KEY;
}
