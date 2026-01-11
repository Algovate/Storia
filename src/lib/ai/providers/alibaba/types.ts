/**
 * Alibaba Cloud (Qwen) Type Definitions
 * 
 * Types for Qwen text models and TTS services
 */

// ============================================================================
// Text Generation Types (Qwen LLM)
// ============================================================================

export interface QwenMessage {
    role: "system" | "user" | "assistant";
    content: string;
}

export interface QwenRequest {
    model: string;
    messages: QwenMessage[];
    temperature?: number;
    max_tokens?: number;
    stream?: boolean;
}

export interface QwenResponse {
    choices: Array<{
        message: {
            role: string;
            content: string;
        };
        finish_reason: string;
    }>;
    usage: {
        prompt_tokens: number;
        completion_tokens: number;
        total_tokens: number;
    };
}

// ============================================================================
// TTS Types (Qwen3-TTS-Flash)
// ============================================================================

export interface QwenTTSParams {
    model: string;
    text: string;
    voice?: string;
    format?: string;
    speed?: number;
    pitch?: number;
    volume?: number;
}

export interface QwenTTSResponse {
    audio: Buffer;
    format: string;
}

export interface QwenTTSApiResponse {
    output: {
        audio: {
            data: string;
            expires_at: number;
            id: string;
            url: string;
        };
        finish_reason: string;
    };
    usage: {
        characters: number;
    };
    request_id: string;
}

// ============================================================================
// Configuration Types
// ============================================================================

export interface AlibabaTextConfig {
    api_url: string;
    default_model?: string;
    model_mappings?: Record<string, string>;
}

export interface AlibabaTTSConfig {
    api_url: string;
    default_model: string;
    default_format: string;
    default_sample_rate: number;
    max_text_length: number;
}
