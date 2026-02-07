/**
 * MiniMax TTS API Types
 * https://platform.minimaxi.com/docs/api-reference/speech-t2a-http.md
 */

// =============================================================================
// Constants
// =============================================================================

/**
 * Default MiniMax TTS configuration
 */
export const DEFAULT_MINIMAX_CONFIG = {
    api_url: "https://api.minimaxi.com/v1/t2a_v2",
    default_model: "speech-2.8-hd",
    default_format: "mp3" as const,
    default_sample_rate: 32000,
    default_bitrate: 128000,
    max_text_length: 10000,
    timeout_ms: 30000,
    default_speed: 1.0,
    default_pitch: 0,
    default_volume: 1.0,
};

/**
 * Supported emotion types for MiniMax TTS
 */
export const MINIMAX_EMOTIONS = [
    "happy",
    "sad",
    "angry",
    "fearful",
    "disgusted",
    "surprised",
    "calm",
    "fluent",
] as const;

export type MinimaxEmotion = typeof MINIMAX_EMOTIONS[number];

// =============================================================================
// Types
// =============================================================================

/**
 * Voice settings for TTS generation
 */
export interface MinimaxVoiceSetting {
    /** Voice ID - from MiniMax system voices or custom voices */
    voice_id: string;
    /** Speech speed: 0.5-2.0, default 1.0 */
    speed?: number;
    /** Volume: 0-10, default 1.0 */
    vol?: number;
    /** Pitch adjustment: -12 to 12, default 0 */
    pitch?: number;
    /** Emotion: happy, sad, angry, fearful, disgusted, surprised, calm, fluent */
    emotion?: MinimaxEmotion;
}

/**
 * Audio output settings
 */
export interface MinimaxAudioSetting {
    /** Sample rate: 8000, 16000, 22050, 24000, 32000, 44100 */
    sample_rate?: number;
    /** Bitrate: 32000, 64000, 128000, 256000 (mp3 only) */
    bitrate?: number;
    /** Audio format */
    format?: "mp3" | "pcm" | "flac" | "wav";
    /** Channel count: 1 (mono) or 2 (stereo) */
    channel?: 1 | 2;
}

/**
 * TTS Request to MiniMax API
 */
export interface MinimaxTTSRequest {
    /** Model name: speech-2.8-hd, speech-2.8-turbo, etc. */
    model: string;
    /** Text to synthesize, max 10000 characters */
    text: string;
    /** Stream mode, default false */
    stream?: boolean;
    /** Voice settings */
    voice_setting: MinimaxVoiceSetting;
    /** Audio output settings */
    audio_setting?: MinimaxAudioSetting;
    /** Enable subtitle generation (non-streaming only) */
    subtitle_enable?: boolean;
    /** Output format: url or hex, default hex */
    output_format?: "url" | "hex";
}

/**
 * TTS Response from MiniMax API
 */
export interface MinimaxTTSResponse {
    data: {
        /** Hex-encoded audio data or URL */
        audio: string;
        /** Status: 1 = synthesizing, 2 = complete */
        status: 1 | 2;
    };
    extra_info?: {
        /** Audio duration in milliseconds */
        audio_length: number;
        /** Audio sample rate */
        audio_sample_rate: number;
        /** Audio file size in bytes */
        audio_size: number;
        /** Bitrate */
        bitrate: number;
        /** Audio format */
        audio_format: string;
        /** Channel count */
        audio_channel: number;
        /** Character count used for billing */
        usage_characters: number;
    };
    /** Trace ID for debugging */
    trace_id: string;
    /** Response status */
    base_resp: {
        /** 0 = success, non-zero = error */
        status_code: number;
        /** Status message */
        status_msg: string;
    };
}

/**
 * MiniMax TTS Configuration
 */
export interface MinimaxTTSConfig {
    api_url: string;
    default_model: string;
    default_format: "mp3" | "pcm" | "flac" | "wav";
    default_sample_rate: number;
    default_bitrate: number;
    max_text_length: number;
    timeout_ms?: number;
    default_speed?: number;
    default_pitch?: number;
    default_volume?: number;
}

/**
 * Synthesize speech parameters (simplified for provider interface)
 */
export interface MinimaxSynthesizeSpeechParams {
    model: string;
    text: string;
    voice: string;
    format?: "mp3" | "pcm" | "flac" | "wav";
    speed?: number;
    pitch?: number;
    volume?: number;
    emotion?: string;
}

/**
 * Synthesize speech response
 */
export interface MinimaxSynthesizeSpeechResponse {
    audio: Buffer;
    format: string;
    duration?: number;
}
