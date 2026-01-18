/**
 * GPTProto API Configuration
 */

import { ApiFormat, ModelVariant } from './types';
import { getVideoConfig } from '@/lib/config/server';

// =============================================================================
// API Endpoints
// =============================================================================

export const API_ENDPOINTS = {
    official: {
        create: 'https://gptproto.com/v1/videos',
        status: (id: string) => `https://gptproto.com/v1/videos/${id}`,
    },
    v3: {
        'sora-2': {
            create: 'https://gptproto.com/api/v3/openai/sora-2/image-to-video',
            status: (id: string) => `https://gptproto.com/api/v3/predictions/${id}/result`,
        },
        'sora-2-pro': {
            create: 'https://gptproto.com/api/v3/openai/sora-2-pro/image-to-video',
            status: (id: string) => `https://gptproto.com/api/v3/predictions/${id}/result`,
        },
    },
    reverse: {
        'sora-2': {
            create: 'https://gptproto.com/api/v3/openai/reverse/sora-2/image-to-video',
            status: (id: string) => `https://gptproto.com/api/v3/predictions/${id}/result`,
        },
        'sora-2-pro': {
            create: 'https://gptproto.com/api/v3/openai/reverse/sora-2-pro/image-to-video',
            status: (id: string) => `https://gptproto.com/api/v3/predictions/${id}/result`,
        },
    },
};

// =============================================================================
// Duration Configurations
// =============================================================================

export const DURATION_CONFIG: Record<ApiFormat, Record<ModelVariant, number[]>> = {
    official: {
        'sora-2': [4, 8, 12],
        'sora-2-pro': [4, 8, 12],
    },
    v3: {
        'sora-2': [4, 8, 12],
        'sora-2-pro': [4, 8, 12],
    },
    reverse: {
        'sora-2': [10, 15],
        'sora-2-pro': [10, 15, 25],
    },
};

// =============================================================================
// Size Mappings
// =============================================================================

/**
 * Get default size from global config
 */
export function getDefaultSize(): string {
    const config = getVideoConfig();
    return config.generation?.default_size || '1280x720';
}

/**
 * Get size map from global config
 */
export function getSizeMap(): Record<string, string> {
    const config = getVideoConfig();
    return config.generation?.size_map || {
        '16:9': '1280x720',
        '9:16': '720x1280',
        '1:1': '1280x720',
        '4:3': '1280x720',
        '3:4': '720x1280',
    };
}

// Keep backward compatibility - export as constants that call functions
// Note: These are evaluated once at module load time, so they won't update if config changes
// For dynamic values, use getDefaultSize() and getSizeMap() functions instead
export const DEFAULT_SIZE = getDefaultSize();
export const SIZE_MAP = getSizeMap();
