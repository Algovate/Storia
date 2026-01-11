/**
 * TTS Adapter Types
 * Common interfaces for Text-to-Speech engines
 */

export type TTSEngine = "volcengine" | "gemini" | "alibaba";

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

/**
 * TTS generation result
 */
export interface TTSResult {
    audioData: Buffer;
    duration?: number;   // milliseconds
    format: "mp3" | "pcm" | "wav";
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
