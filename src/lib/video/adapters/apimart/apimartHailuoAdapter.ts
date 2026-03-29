/**
 * Apimart Hailuo Adapter
 *
 * Integration with Apimart's MiniMax-Hailuo-02 video generation API.
 *
 * API Reference: https://docs.apimart.ai/en/api-reference/videos/minimax-hailuo/generation.md
 *
 * Constraints:
 * - Duration: 5s or 10s (1080p only supports 5s)
 * - Resolution: 512p, 768p, 1080p
 */

import { registerAdapter } from '../index';
import { BaseApimartAdapter } from './baseAdapter';
import { VideoShotSpec } from '@/types/shotSpec';
import { getProvidersConfig } from '@/lib/config/loader';
import { toPublicUrl, isPublicUrl } from '../utils/publicUrl';
import { collectReferenceImageUrls } from '../utils/referenceInputs';

// ============================================================================
// Constants
// ============================================================================

const MODEL_NAME = 'MiniMax-Hailuo-02' as const;

const SUPPORTED_DURATIONS = [5, 10] as const;
const DEFAULT_DURATION = 10;

const RESOLUTIONS = ['512p', '768p', '1080p'] as const;
const DEFAULT_RESOLUTION = '768p' as const;

// 1080p only supports 5s duration
const MAX_DURATION_FOR_1080P = 5;

// ============================================================================
// Types
// ============================================================================

type HailuoResolution = (typeof RESOLUTIONS)[number];
type HailuoDuration = (typeof SUPPORTED_DURATIONS)[number];

interface HailuoPayload {
    model: typeof MODEL_NAME;
    prompt: string;
    duration: HailuoDuration;
    resolution: HailuoResolution;
    prompt_optimizer: boolean;
    first_frame_image?: string;
    last_frame_image?: string;
    reference_images?: string[];
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Resolve duration to supported value (5 or 10)
 */
function resolveDuration(requestedDuration: number | undefined): HailuoDuration {
    if (!requestedDuration || requestedDuration < 8) return 5;
    return 10;
}

/**
 * Resolve resolution, applying constraint: 1080p only supports 5s
 */
function resolveResolution(
    requestedResolution: string | undefined,
    duration: HailuoDuration
): HailuoResolution {
    const resolution = (requestedResolution || DEFAULT_RESOLUTION) as HailuoResolution;

    // 1080p only supports 5s - downgrade if needed
    if (resolution === '1080p' && duration > MAX_DURATION_FOR_1080P) {
        return '768p';
    }

    return resolution;
}

/**
 * Convert image input to public URL if possible
 */
function resolveImageUrl(imageInput: string | null | undefined): string | null {
    if (!imageInput) return null;

    const publicUrl = toPublicUrl(imageInput);
    if (publicUrl && isPublicUrl(publicUrl)) {
        return publicUrl;
    }

    if (imageInput.startsWith('http') || imageInput.startsWith('data:')) {
        return imageInput;
    }

    return null;
}

// ============================================================================
// Adapter
// ============================================================================

export class ApimartHailuoAdapter extends BaseApimartAdapter {
    name = 'apimart-hailuo';

    protected get config() {
        return getProvidersConfig().apimart?.hailuo;
    }

    protected async buildPayload(spec: VideoShotSpec): Promise<HailuoPayload> {
        const { inputs, parameters } = spec;

        const duration = resolveDuration(parameters.duration);
        const resolution = resolveResolution(parameters.resolution, duration);

        const payload: HailuoPayload = {
            model: MODEL_NAME,
            prompt: inputs.positivePrompt,
            duration,
            resolution,
            prompt_optimizer: true,
        };

        // Add start frame image
        const startImageUrl = resolveImageUrl(inputs.startImage);
        if (startImageUrl) {
            payload.first_frame_image = startImageUrl;
        }

        // Add end frame image
        const endImageUrl = resolveImageUrl(inputs.endImage);
        if (endImageUrl) {
            payload.last_frame_image = endImageUrl;
        }

        const refImages = collectReferenceImageUrls(inputs, { includeStartImage: false, limit: 5 });
        if (refImages.length > 0) {
            payload.reference_images = refImages;
        }

        return payload;
    }
}

// Register Adapter
registerAdapter('apimart-hailuo', () => new ApimartHailuoAdapter());
