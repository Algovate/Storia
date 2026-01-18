import fs from 'fs';
import path from 'path';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import { Readable } from 'stream';
import { GenerateContentConfig } from '@google/genai';
import { genAI } from '../ai/config';
import { getEffectiveModel } from "@/lib/config/server";
import { resolveModelProvider } from "@/lib/ai/modelRegistry";
import { getTTSAdapter } from "../adapters/tts";
import { VoiceConfig, Character } from "@/types/episode";
import {
    buildTTSPrompt,
    parseMultiSpeakerDialogue,
    buildMultiSpeakerPrompt,
    type SpeakerInfo
} from '../tts/promptBuilder';
import { getVoiceNameForCharacter } from '../voice/recommendation';
import { isValidVoiceIdForAnyEngine, resolveGeminiVoiceId } from '../voice/utils';
import { recommendNarrationVoiceConfig } from '../voice/narrationRecommendation';
import { findCharacterFromDialogue } from './soundDesign';

// Set ffmpeg path
ffmpeg.setFfmpegPath(ffmpegInstaller.path);

// ============================================================================
// Types
// ============================================================================

/**
 * Multi-speaker configuration for Gemini TTS
 */
export interface MultiSpeakerConfig {
    speakers: Array<{
        name: string;
        voiceConfig: VoiceConfig;
        emotion?: string | null;
    }>;
}

/**
 * Single speaker speech configuration
 */
interface SingleSpeakerSpeechConfig {
    voiceConfig: {
        prebuiltVoiceConfig: {
            voiceName: string;
        };
    };
}

/**
 * Multi-speaker voice configuration item
 */
interface MultiSpeakerVoiceConfigItem {
    speaker: string;
    voiceConfig: {
        prebuiltVoiceConfig: {
            voiceName: string;
        };
    };
}

/**
 * Multi-speaker speech configuration
 */
interface MultiSpeakerSpeechConfig {
    multi_speaker_voice_config: MultiSpeakerVoiceConfigItem[];
}

/**
 * Union type for speech configuration
 */
type SpeechConfigType = SingleSpeakerSpeechConfig | MultiSpeakerSpeechConfig;

// SpeakerInfo type is imported from ttsPromptBuilder

// ============================================================================
// Constants
// ============================================================================

// Voice constants are now in voice/constants.ts to avoid importing Node.js modules in client code
import { VOICES, VOICE_MAPPING, DEFAULT_VOICE } from '../voice/constants';
import type { VoiceId } from '../voice/constants';

// Re-export for backward compatibility
export { VOICES };
export type { VoiceId };

/**
 * Generates speech from text.
 * Dispatches to the appropriate engine (Volcengine vs Gemini) based on configuration.
 * 
 * @param text - Text to convert to speech
 * @param voiceConfigOrId - VoiceConfig object or legacy voiceId string
 * @param outputFilename - Output filename for the audio file
 * @param outputDir - Output directory for the audio file
 * @param emotion - Optional emotion string to influence voice style
 * @param multiSpeakerConfig - Optional multi-speaker configuration for dialogue scenes
 * @param characters - Optional array of characters for multi-speaker dialogue resolution
 * @param character - Optional character object for richer voice traits (identity, profession, story role)
 * @param sceneMood - Optional scene mood for contextual voice adjustment
 * @param isNarration - Whether this is narration (uses narrator identity instead of character)
 */
export async function generateSpeechWithDuration(
    text: string,
    voiceConfigOrId: VoiceConfig | string,
    outputFilename: string,
    outputDir: string,
    emotion?: string | null,
    multiSpeakerConfig?: MultiSpeakerConfig,
    characters?: Character[],
    character?: Character | null,
    sceneMood?: string | null,
    isNarration?: boolean
): Promise<{ audioUrl: string; durationMs?: number; promptText: string }> {
    const fullPath = path.join(process.cwd(), outputDir, outputFilename);
    const audioUrl = `/${path.relative(path.join(process.cwd(), 'public'), fullPath)}`;
    const outputDirAbsolute = path.join(process.cwd(), outputDir);

    // Create directory if not exists
    if (!fs.existsSync(outputDirAbsolute)) {
        fs.mkdirSync(outputDirAbsolute, { recursive: true });
    }

    // Extract voiceId
    let voiceId: string;
    if (typeof voiceConfigOrId === 'string') {
        voiceId = voiceConfigOrId;
    } else {
        voiceId = voiceConfigOrId.voiceId;
    }

    // Auto-recommend voiceName if not specified
    if ((!voiceId || !isValidVoiceIdForAnyEngine(voiceId)) && character) {
        voiceId = getVoiceNameForCharacter(character);
    }

    // Determine which model/engine to use
    const ttsModel = getEffectiveModel("tts");
    const isVolcengine = ttsModel?.includes("doubao") || ttsModel?.includes("volcengine");

    // -------------------------------------------------------------------------
    // Path A: Volcengine TTS (Standard TTS)
    // -------------------------------------------------------------------------
    if (isVolcengine) {
        if (multiSpeakerConfig) {
            console.warn("[TTS] Volcengine does not support multi-speaker prompt. Falling back to single speaker.");
        }

        const adapter = getTTSAdapter("volcengine");

        // Resolve voice ID (adapter handles Volcengine/Gemini mapping internally usually, 
        // but here we pass the ID directly. Volcengine adapter expects Volcengine IDs or legacy IDs)
        // We use the raw voiceId here, letting the adapter map it.

        try {
            const result = await adapter.generateSpeech({
                text,
                voiceId: voiceId, // Adapter will resolve `vc_` etc.
                emotion: emotion || undefined,
            });

            // Write audio file
            fs.writeFileSync(fullPath, result.audioData);

            return {
                audioUrl,
                durationMs: result.duration,
                promptText: text // Volcengine prompt is just the text
            };
        } catch (error) {
            console.error("[TTS] Volcengine generation failed:", error);
            throw error;
        }
    }

    // -------------------------------------------------------------------------
    // Path B: Gemini TTS (LLM-based)
    // -------------------------------------------------------------------------

    // Resolve voice ID (handle legacy or default) for Gemini
    const selectedVoice = resolveGeminiVoiceId(voiceId);

    // Get full VoiceConfig object
    const voiceConfig: VoiceConfig = typeof voiceConfigOrId === 'string'
        ? { voiceId: selectedVoice }
        : voiceConfigOrId;

    // Check for multi-speaker dialogue
    const multiSpeakerDialogue = parseMultiSpeakerDialogue(text);
    const isMultiSpeaker = multiSpeakerConfig !== undefined ||
        (multiSpeakerDialogue !== null && characters && characters.length > 0);

    // Build prompt and speech config
    let promptText: string;
    let speechConfig: SpeechConfigType;

    if (isMultiSpeaker) {
        const speakers = buildSpeakerList(multiSpeakerConfig, multiSpeakerDialogue, characters, emotion);

        if (speakers.length > 1) {
            // Multi-speaker scenario
            promptText = buildMultiSpeakerPrompt(speakers, sceneMood);
            speechConfig = buildMultiSpeakerSpeechConfig(speakers);
        } else {
            // Fallback to single speaker
            ({ promptText, speechConfig } = buildSingleSpeakerConfig(voiceConfig, text, emotion, selectedVoice, character, sceneMood, isNarration));
        }
    } else {
        // Single speaker scenario - use natural language prompts
        ({ promptText, speechConfig } = buildSingleSpeakerConfig(voiceConfig, text, emotion, selectedVoice, character, sceneMood, isNarration));
    }

    try {
        const config: GenerateContentConfig & { speechConfig: SpeechConfigType } = {
            responseModalities: ["Audio"],
            speechConfig,
        };

        // Use the Gemini model from configuration
        // If we reached here, ttsModel is NOT volcengine.
        let modelToUse: string;
        if (ttsModel && !ttsModel.includes("doubao")) {
            // Resolve the actual model ID from configuration
            const resolved = resolveModelProvider(ttsModel);
            modelToUse = resolved.realModelId;
        } else {
            // Fallback: use default TTS model from config
            const defaultTtsModel = getEffectiveModel("tts");
            if (defaultTtsModel && !defaultTtsModel.includes("doubao")) {
                const resolved = resolveModelProvider(defaultTtsModel);
                modelToUse = resolved.realModelId;
            } else {
                // Final fallback: use gemini-2-5-flash-tts from config
                const resolved = resolveModelProvider("gemini-2-5-flash-tts");
                modelToUse = resolved.realModelId;
            }
        }

        const response = await genAI.models.generateContent({
            model: modelToUse,
            contents: [{ role: 'user', parts: [{ text: promptText }] }],
            config
        });

        // Extract audio data from response
        const audioData = extractAudioData(response);
        if (!audioData) {
            const candidate = response.candidates?.[0];
            const finishReason = candidate?.finishReason;
            const safetyRatings = candidate?.safetyRatings;

            console.error("Gemini TTS Failed", JSON.stringify({
                finishReason,
                safetyRatings,
                responseId: response.responseId
            }, null, 2));

            if (finishReason === 'SAFETY') {
                throw new Error("语音生成失败：内容触发了安全过滤器");
            } else if (finishReason === 'OTHER') {
                throw new Error("语音生成失败：AI模型拒绝处理该内容（可能是因为包含非语言声音如尖叫/拟声词）");
            } else {
                throw new Error(`语音生成失败：无音频数据 (原因: ${finishReason || 'Unknown'})`);
            }
        }

        // Convert raw PCM to MP3 using ffmpeg
        const durationMs = Math.round((audioData.length / 2 / 24000) * 1000);
        await convertAudioToMP3(audioData, fullPath);

        return { audioUrl, durationMs, promptText };

    } catch (error) {
        console.error("Gemini TTS Error:", error);
        throw error;
    }
}

export async function generateSpeech(
    text: string,
    voiceConfigOrId: VoiceConfig | string,
    outputFilename: string,
    outputDir: string,
    emotion?: string | null,
    multiSpeakerConfig?: MultiSpeakerConfig,
    characters?: Character[],
    character?: Character | null,
    sceneMood?: string | null,
    isNarration?: boolean
): Promise<string> {
    const { audioUrl } = await generateSpeechWithDuration(
        text,
        voiceConfigOrId,
        outputFilename,
        outputDir,
        emotion,
        multiSpeakerConfig,
        characters,
        character,
        sceneMood,
        isNarration
    );
    return audioUrl;
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Resolve voice ID, handling legacy mappings and validation
 * NOTE: This file uses Gemini TTS API, so only Gemini voices are valid.
 * Volcengine voices (starting with vc_ or containing _bigtts) will be mapped to default.
 */


/**
 * Build speaker list for multi-speaker dialogue
 */
function buildSpeakerList(
    multiSpeakerConfig: MultiSpeakerConfig | undefined,
    multiSpeakerDialogue: Array<{ speaker: string; text: string }> | null,
    characters: Character[] | undefined,
    emotion: string | null | undefined
): SpeakerInfo[] {
    if (multiSpeakerConfig && multiSpeakerDialogue) {
        // Use provided multi-speaker config with parsed dialogue
        return multiSpeakerDialogue.map((part, idx) => {
            const config = multiSpeakerConfig.speakers[idx] || multiSpeakerConfig.speakers[0];
            // Try to find character for richer voice traits
            const foundCharacter = characters?.find(c => c.name === part.speaker);
            return {
                name: part.speaker,
                text: part.text,
                voiceConfig: config.voiceConfig,
                emotion: config.emotion,
                character: foundCharacter,
            };
        });
    }

    if (multiSpeakerDialogue && characters) {
        // Auto-detect from dialogue and characters
        return multiSpeakerDialogue.map(part => {
            const foundCharacter = characters.find(c => c.name === part.speaker);
            const charVoiceConfig = foundCharacter
                ? (foundCharacter.voiceConfig || { voiceId: getVoiceNameForCharacter(foundCharacter) })
                : { voiceId: DEFAULT_VOICE };

            return {
                name: part.speaker,
                text: part.text,
                voiceConfig: charVoiceConfig,
                emotion: emotion,
                character: foundCharacter || undefined,
            };
        });
    }

    return [];
}

/**
 * Build single speaker speech configuration
 */
function buildSingleSpeakerConfig(
    voiceConfig: VoiceConfig,
    text: string,
    emotion: string | null | undefined,
    voiceName: string,
    character?: Character | null,
    sceneMood?: string | null,
    isNarration?: boolean
): { promptText: string; speechConfig: SingleSpeakerSpeechConfig } {
    return {
        promptText: buildTTSPrompt(voiceConfig, text, emotion, character, sceneMood, isNarration),
        speechConfig: {
            voiceConfig: {
                prebuiltVoiceConfig: {
                    voiceName,
                },
            },
        },
    };
}

/**
 * Build multi-speaker speech configuration
 */
function buildMultiSpeakerSpeechConfig(speakers: SpeakerInfo[]): MultiSpeakerSpeechConfig {
    return {
        multi_speaker_voice_config: speakers.map(speaker => {
            const speakerVoiceId = resolveGeminiVoiceId(speaker.voiceConfig.voiceId);
            return {
                speaker: speaker.name,
                voiceConfig: {
                    prebuiltVoiceConfig: {
                        voiceName: speakerVoiceId,
                    },
                },
            };
        }),
    };
}

/**
 * Extract audio data from Gemini API response
 */
function extractAudioData(response: {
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
            return Buffer.from(part.inlineData.data, 'base64');
        }
    }

    return null;
}

/**
 * Convert raw PCM audio to MP3 using ffmpeg
 */
function convertAudioToMP3(audioData: Buffer, outputPath: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
        const inputStream = Readable.from(audioData);

        ffmpeg(inputStream)
            .inputFormat('s16le')
            .inputOptions(['-ac 1', '-ar 24000'])
            .audioCodec('libmp3lame')
            .format('mp3')
            .on('error', (err) => {
                console.error('An error occurred during audio conversion: ' + err.message);
                reject(err);
            })
            .on('end', () => {
                resolve();
            })
            .save(outputPath);
    });
}

// ============================================================================
// Public API
// ============================================================================

export async function checkAudioService(): Promise<boolean> {
    return !!process.env.LLM_API_KEY;
}

/**
 * Generate speech for a panel
 * Wrapper function that handles panel-specific logic
 */
export async function generatePanelSpeech(
    panel: {
        id: string;
        dialogue?: string | null;
        narration?: string | null;
        emotion?: string | null;
        scene?: { mood?: string | null } | null;
        episode?: { characters?: any[] } | null;  // Use any[] to accept Prisma structure
    },
    _options: Record<string, unknown>
): Promise<{
    audioUrl: string;
    textToSpeak?: string;
    isNarration?: boolean;
    voiceId?: string;
    promptText?: string;
}> {
    const isNarration = !panel.dialogue && !!panel.narration;
    const textToSpeak = (panel.dialogue || panel.narration || "").trim();

    if (!textToSpeak) {
        throw new Error("No text to generate speech from");
    }

    const { getStorageAudioPath } = await import("@/lib/config/server");
    const audioStoragePath = getStorageAudioPath();
    const outputDir = `${audioStoragePath}/${panel.id.substring(0, 8)}`;
    const outputFilename = `panel_${panel.id}_${Date.now()}.mp3`;

    const characters = panel.episode?.characters || [];

    // Determine voice based on narration vs dialogue and character settings
    let voiceId: string;
    let characterForSpeech: Character | undefined;

    if (isNarration) {
        // For narration, use narrator voice recommendation
        const narrationVoiceConfig = recommendNarrationVoiceConfig(
            undefined, // styleDetail - could be extracted from episode/series if needed
            undefined  // stylePreset - could be extracted from episode/series if needed
        );
        voiceId = narrationVoiceConfig.voiceId || DEFAULT_VOICE;
    } else {
        // For dialogue, find the character speaking
        // findCharacterFromDialogue expects Prisma CharacterWithReferenceImage type
        const foundCharacter = characters.length > 0
            ? findCharacterFromDialogue(textToSpeak, characters)
            : null;

        characterForSpeech = foundCharacter ? (foundCharacter as Character) : undefined;

        if (characterForSpeech) {
            // Use character's voice configuration
            if (characterForSpeech.voiceConfig) {
                // Parse voiceConfig if it's a JSON string
                let voiceConfig: VoiceConfig;
                if (typeof characterForSpeech.voiceConfig === 'string') {
                    try {
                        voiceConfig = JSON.parse(characterForSpeech.voiceConfig);
                    } catch {
                        voiceConfig = { voiceId: getVoiceNameForCharacter(characterForSpeech) };
                    }
                } else {
                    voiceConfig = characterForSpeech.voiceConfig;
                }
                voiceId = voiceConfig.voiceId || getVoiceNameForCharacter(characterForSpeech);
            } else {
                // Fallback to voice recommendation based on character attributes
                voiceId = getVoiceNameForCharacter(characterForSpeech);
            }
        } else {
            // No character found in dialogue, use default voice
            voiceId = DEFAULT_VOICE;
        }
    }

    const { audioUrl, promptText } = await generateSpeechWithDuration(
        textToSpeak,
        voiceId,
        outputFilename,
        outputDir,
        panel.emotion,
        undefined, // multiSpeakerConfig
        characters.length > 0 ? (characters as Character[]) : undefined,
        characterForSpeech,
        panel.scene?.mood,
        isNarration
    );

    return {
        audioUrl,
        textToSpeak,
        isNarration,
        voiceId,
        promptText,
    };
}
