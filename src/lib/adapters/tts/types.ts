/**
 * TTS Adapter Types
 * 
 * Common interfaces and utilities for Text-to-Speech engines.
 * Provides type safety and validation for TTS operations.
 */

/** Supported TTS engine types */
export type TTSEngine = "volcengine" | "gemini" | "alibaba" | "minimax";

/**
 * Voice category for filtering
 */
export type VoiceCategory =
    | "general"      // 通用场景
    | "emotion"      // 多情感音色
    | "roleplay"     // 角色扮演
    | "narrator"     // 旁白解说
    | "child"        // 童声
    | "dialect"      // 方言口音
    | "english";     // 英文音色

/**
 * Voice definition for TTS engines
 */
export interface TTSVoice {
    id: string;
    name: string;
    gender: "male" | "female";
    language: string;
    engine: TTSEngine;

    // Volcengine specific
    voiceType?: string;       // e.g., "zh_female_cancan_mars_bigtts"

    // Categorization
    category?: VoiceCategory;
    ageGroup?: "child" | "teen" | "adult" | "elder";
    dialect?: string;         // e.g., "北京口音", "四川口音"
    tags?: string[];          // e.g., ["温柔", "知性", "甜美"]

    // Emotion support
    emotion?: string[];       // Available emotions for multi-emotion voices

    // Description
    description?: string;
}

/**
 * TTS generation request
 */
export interface TTSRequest {
    text: string;
    voiceId: string;
    emotion?: string;
    speed?: number;      // 0.2-3.0, default 1.0
    pitch?: number;      // 0.1-3.0, default 1.0
    volume?: number;     // 0.1-3.0, default 1.0
}

/** Supported audio output formats */
export type AudioFormat = "mp3" | "pcm" | "wav" | "ogg";

/**
 * TTS generation result
 */
export interface TTSResult {
    /** Raw audio data */
    audioData: Buffer;
    /** Duration in milliseconds */
    duration?: number;
    /** Audio format */
    format: AudioFormat;
}

/**
 * TTS Adapter interface
 * All TTS engines must implement this interface
 */
export interface TTSAdapter {
    engine: TTSEngine;
    generateSpeech(request: TTSRequest): Promise<TTSResult>;
    getAvailableVoices(): TTSVoice[];
    isVoiceAvailable(voiceId: string): boolean;
}

// ============================================================================
// Type Guards and Validators
// ============================================================================

/**
 * Check if a value is a valid audio format
 * @param format - Value to check
 * @returns True if valid audio format
 */
export function isValidAudioFormat(format: unknown): format is AudioFormat {
    return typeof format === 'string' &&
        ['mp3', 'pcm', 'wav', 'ogg'].includes(format);
}

/**
 * Type guard for TTSResult
 * @param value - Value to check
 * @returns True if value is a valid TTSResult
 */
export function isTTSResult(value: unknown): value is TTSResult {
    if (typeof value !== 'object' || value === null) return false;
    const obj = value as Partial<TTSResult>;
    return Buffer.isBuffer(obj.audioData) &&
        isValidAudioFormat(obj.format);
}

/**
 * Get MIME type for audio format
 * @param format - Audio format
 * @returns MIME type string
 */
export function getAudioMimeType(format: AudioFormat): string {
    const mimeTypes: Record<AudioFormat, string> = {
        mp3: 'audio/mpeg',
        wav: 'audio/wav',
        pcm: 'audio/pcm',
        ogg: 'audio/ogg',
    };
    return mimeTypes[format];
}
