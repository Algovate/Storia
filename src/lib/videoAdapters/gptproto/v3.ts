/**
 * GPTProto V3 Format Implementation
 */

import { GenerationResult, TaskStatus } from '../index';
import { GptprotoAdapterConfig, V3CreateResponse, V3StatusResponse, ApiFormat } from './types';
import { API_ENDPOINTS } from './config';

/**
 * Generate video using V3 API format
 */
export async function generateV3(
    config: GptprotoAdapterConfig,
    apiKey: string,
    prompt: string,
    duration: number,
    startImage?: string | null
): Promise<GenerationResult> {
    const endpoints = API_ENDPOINTS.v3[config.modelVariant];

    const payload: Record<string, unknown> = {
        prompt,
        duration,
    };

    // V3 format accepts image URL directly
    if (startImage) {
        if (startImage.startsWith('http')) {
            payload.image = startImage;
        } else {
            console.warn(`[${config.logPrefix}] V3 format requires image URL, local file not supported`);
        }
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

    console.log(`[${config.logPrefix}] Task created:`, result.data.id);

    return {
        success: true,
        taskId: result.data.id,
        metadata: { format: 'v3', model: config.modelVariant, duration },
    };
}

/**
 * Check status using V3/Reverse API format
 */
export async function checkStatusV3(
    config: GptprotoAdapterConfig,
    apiKey: string,
    taskId: string
): Promise<TaskStatus> {
    const endpoints = config.apiFormat === 'v3'
        ? API_ENDPOINTS.v3[config.modelVariant]
        : API_ENDPOINTS.reverse[config.modelVariant];

    const response = await fetch(endpoints.status(taskId), {
        method: 'GET',
        headers: { 'Authorization': apiKey },
    });

    if (!response.ok) {
        return { status: 'failed', error: `Status check failed: ${response.status}` };
    }

    const result = await response.json() as V3StatusResponse;

    if (result.code !== 200) {
        return { status: 'failed', error: result.message };
    }

    console.log(`[${config.logPrefix}] Task ${taskId}:`, result.data.status);

    switch (result.data.status) {
        case 'queued':
            return { status: 'pending' };
        case 'processing':
        case 'in_progress':
            return { status: 'processing' };
        case 'succeeded':
        case 'completed': {
            const videoUrl = result.data.outputs?.[0];
            if (!videoUrl) {
                return { status: 'failed', error: 'No video URL in output' };
            }
            return { status: 'completed', assetUrl: videoUrl };
        }
        case 'failed':
            return { status: 'failed', error: result.data.error || 'Generation failed' };
        default:
            return { status: 'pending' };
    }
}
