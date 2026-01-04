/**
 * GPTProto Official Format Implementation
 */

import { GenerationResult, TaskStatus } from '../index';
import { GptprotoAdapterConfig, OfficialCreateResponse, OfficialStatusResponse } from './types';
import { API_ENDPOINTS } from './config';
import { prepareImageBlob, mapAspectRatioToSize } from './utils';

/**
 * Generate video using Official API format
 */
export async function generateOfficial(
    config: GptprotoAdapterConfig,
    apiKey: string,
    prompt: string,
    duration: number,
    startImage?: string | null,
    aspectRatio?: string
): Promise<GenerationResult> {
    const formData = new FormData();
    formData.append('model', config.modelVariant);
    formData.append('prompt', prompt);
    formData.append('seconds', String(duration));
    formData.append('size', mapAspectRatioToSize(aspectRatio));

    // Log the prompt being sent
    console.log(`[${config.logPrefix}] Sending prompt:`, prompt.substring(0, 200));

    if (startImage) {
        const imageBlob = await prepareImageBlob(startImage, config.logPrefix);
        if (imageBlob) {
            formData.append('input_reference', imageBlob, 'input_reference.png');
            console.log(`[${config.logPrefix}] Image attached: ${imageBlob.size} bytes, type: ${imageBlob.type}`);
        } else {
            console.warn(`[${config.logPrefix}] Failed to attach image, generating text-to-video instead`);
        }
    } else {
        console.log(`[${config.logPrefix}] No start image provided, using text-to-video`);
    }

    const response = await fetch(API_ENDPOINTS.official.create, {
        method: 'POST',
        headers: { 'Authorization': apiKey },
        body: formData,
    });

    if (!response.ok) {
        const errorText = await response.text();
        console.error(`[${config.logPrefix}] API error response:`, errorText);
        return { success: false, error: `API error: ${response.status} - ${errorText}` };
    }

    const result = await response.json() as OfficialCreateResponse;
    console.log(`[${config.logPrefix}] API response:`, JSON.stringify(result));

    if (!result.id) {
        return { success: false, error: 'No video ID returned' };
    }

    console.log(`[${config.logPrefix}] Task created: ${result.id}, status: ${result.status}`);

    return {
        success: true,
        taskId: result.id,
        metadata: { format: 'official', model: config.modelVariant, duration, prompt: prompt.substring(0, 100) },
    };
}

/**
 * Check status using Official API format
 */
export async function checkStatusOfficial(
    config: GptprotoAdapterConfig,
    apiKey: string,
    taskId: string
): Promise<TaskStatus> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const response = await fetch(API_ENDPOINTS.official.status(taskId), {
        method: 'GET',
        headers: { 'Authorization': apiKey },
        signal: controller.signal,
    }).finally(() => clearTimeout(timeoutId));

    if (!response.ok) {
        return { status: 'failed', error: `Status check failed: ${response.status}` };
    }

    const result = await response.json() as OfficialStatusResponse;

    console.log(`[${config.logPrefix}] Task ${taskId}:`, result.status, `${result.progress}%`);

    switch (result.status) {
        case 'queued':
        case 'pending':
            return { status: 'pending', progress: result.progress };
        case 'running':
        case 'in_progress':
            return { status: 'processing', progress: result.progress };
        case 'completed': {
            // Try soraVideoUrl first, fallback to /content endpoint
            let videoUrl = result.soraVideoUrl;
            if (!videoUrl) {
                videoUrl = `https://gptproto.com/v1/videos/${taskId}/content`;
                console.log(`[${config.logPrefix}] Using /content endpoint for video: ${videoUrl}`);
            }
            return { status: 'completed', assetUrl: videoUrl };
        }
        case 'failed':
            return { status: 'failed', error: result.error?.message || 'Generation failed' };
        default:
            return { status: 'pending' };
    }
}
