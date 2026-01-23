/**
 * GPTProto Reverse Format Implementation
 * Supports longer videos (10-25s) and character consistency
 * 
 * Note: Sora models (supports_start_frame: false) use images as reference images
 * for style/character consistency, NOT as start frames to control the first frame of video
 */

import { GenerationResult } from '../index';
import { VideoShotSpec } from '@/types/shotSpec';
import { GptprotoAdapterConfig, V3CreateResponse } from './types';
import { API_ENDPOINTS } from './config';

/**
 * Generate video using Reverse API format
 */
export async function generateReverse(
    config: GptprotoAdapterConfig,
    apiKey: string,
    prompt: string,
    duration: number,
    startImage?: string | null,
    spec?: VideoShotSpec
): Promise<GenerationResult> {
    const endpoints = API_ENDPOINTS.reverse[config.modelVariant];

    // Reverse format uses different size notation
    const size = config.modelVariant === 'sora-2-pro' ? 'large' : 'small';
    const orientation = 'landscape'; // Default to landscape

    const payload: Record<string, unknown> = {
        model: config.modelVariant,
        prompt,
        duration,
        size,
        orientation,
        images: [] as string[],
    };

    // Add reference image (for Sora models, this is a reference image, not a start frame)
    if (startImage && startImage.startsWith('http')) {
        (payload.images as string[]).push(startImage);
    }

    // Character consistency: If we have a character reference video/image
    const characterUrl = spec?.inputs?.characterReferenceUrl || (spec as unknown as Record<string, unknown>)?.characterReferenceUrl as string | undefined;
    if (characterUrl) {
        payload.character_url = characterUrl;
        console.log(`[${config.logPrefix}] Using character reference:`, characterUrl);
    }

    const response = await fetch(endpoints.create, {
        method: 'POST',
        headers: {
            'Authorization': apiKey,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        const errorText = await response.text();
        return { success: false, error: `API error: ${response.status} - ${errorText}` };
    }

    const result = await response.json() as V3CreateResponse;

    if (result.code !== 200 || !result.data?.id) {
        return { success: false, error: result.message || 'Failed to create task' };
    }

    console.log(`[${config.logPrefix}] Reverse task created:`, result.data.id, `duration: ${duration}s`);

    return {
        success: true,
        taskId: result.data.id,
        metadata: { format: 'reverse', model: config.modelVariant, duration, size, orientation },
    };
}
