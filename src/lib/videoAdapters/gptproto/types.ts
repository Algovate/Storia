/**
 * GPTProto Adapter Types
 */

// =============================================================================
// Core Types
// =============================================================================

export type ApiFormat = 'official' | 'v3' | 'reverse';
export type ModelVariant = 'sora-2' | 'sora-2-pro';

export interface GptprotoAdapterConfig {
    adapterName: string;
    apiFormat: ApiFormat;
    modelVariant: ModelVariant;
    capabilitiesModel: string;
    logPrefix: string;
}

// =============================================================================
// Official Format Response Types
// =============================================================================

export interface OfficialCreateResponse {
    id: string;
    object: string;
    model: string;
    status: string;
    progress: number;
    created_at: number;
    size: string;
    seconds: string;
}

export interface OfficialStatusResponse {
    id: string;
    status: 'queued' | 'pending' | 'running' | 'in_progress' | 'completed' | 'failed';
    progress: number;
    soraVideoUrl?: string;
    error?: { message: string; code?: string };
}

// =============================================================================
// V3/Reverse Format Response Types
// =============================================================================

export interface V3CreateResponse {
    code: number;
    message: string;
    data: {
        id: string;
        model: string;
        status: string;
        urls: { get: string };
        createdAt: string;
    };
}

export interface V3StatusResponse {
    code: number;
    message: string;
    data: {
        id: string;
        status: 'queued' | 'processing' | 'in_progress' | 'succeeded' | 'completed' | 'failed';
        outputs?: string[];
        error?: string;
    };
}

// =============================================================================
// Smart Selection Types
// =============================================================================

export interface SmartSelectionContext {
    duration: number;
    imageUrl?: string | null;
    hasCharacterReference?: boolean;
}

export interface SmartFormatResult {
    format: ApiFormat;
    reason: string;
}
