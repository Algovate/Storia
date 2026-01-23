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

export interface QwenTTSParams {
    model: string;
    text: string;
    voice?: string;
    format?: "mp3" | "wav" | "pcm";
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
            url: string;
        };
    };
    usage: {
        text_characters: number;
    };
    request_id: string;
}

export interface AlibabaTextConfig {
    api_url: string;
    models: Record<string, string>;
    default_model: string;
    default_temperature: number;
    default_max_tokens: number;
}

export interface AlibabaTTSConfig {
    api_url: string;
    default_model: string;
    default_format: string;
    default_sample_rate: number;
    max_text_length: number;
}

// Image Generation Types
export interface AlibabaImageConfig {
    api_url: string;
    default_model?: string; // Should match usage in provider
    resolution_map?: Record<string, string>;
}

export interface WanImageRequest {
    model: string;
    input: {
        prompt: string;
        negative_prompt?: string;
    };
    parameters: {
        size?: string; // e.g. "1024*1024"
        n?: number;    // Number of images, default 1
        steps?: number;
        seed?: number;
    };
}

// Multimodal Generation Types (Wan 2.6 T2I)
export interface WanMultimodalRequest {
    model: string;
    input: {
        messages: Array<{
            role: string;
            content: Array<{
                text: string;
            }>;
        }>;
    };
    parameters: {
        size?: string;
        n?: number;
        prompt_extend?: boolean;
        watermark?: boolean;
        negative_prompt?: string;
    };
}

export interface WanMultimodalResponse {
    output: {
        choices: Array<{
            message: {
                role: string;
                content: Array<{
                    image: string;
                    type: string;
                }>;
            };
            finish_reason: string;
        }>;
    };
    usage?: {
        image_count: number;
        size: string;
    };
    request_id: string;
}

// DashScope Async Task Types
export enum WanTaskStatus {
    PENDING = "PENDING",
    RUNNING = "RUNNING",
    SUCCEEDED = "SUCCEEDED",
    FAILED = "FAILED",
    UNKNOWN = "UNKNOWN",
}

export interface WanAsyncResponse {
    output: {
        task_id: string;
        task_status: WanTaskStatus;
    };
    request_id: string;
}

export interface WanTaskResult {
    output: {
        task_id: string;
        task_status: WanTaskStatus;
        video_url?: string;
        results?: Array<{
            url: string;
        }>;
        error_message?: string;
    };
    request_id: string;
}

export interface WanImageResponse {
    images: Array<{
        url: string;
    }>;
}

// Video Generation Types (video-synthesis API)
export interface WanVideoRequest {
    model: string;
    input: {
        prompt?: string;
        img_url?: string;
    };
    parameters: {
        resolution?: string; // "480P" | "720P" | "1080P"
        duration?: number;
        prompt_extend?: boolean;
        seed?: number;
        watermark?: boolean;
        negative_prompt?: string;
        shot_type?: string;
        audio?: boolean;
    };
}

export interface WanVideoResponse {
    output: {
        video_url: string;
    };
    usage?: {
        video_count: number;
    };
}
