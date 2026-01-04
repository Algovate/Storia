/**
 * GPTProto Base Adapter
 *
 * Shared implementation for GPTProto Sora 2 video generation adapters.
 * Both sora-2 and sora-2-pro use identical API, differing only in model parameter.
 *
 * API Reference: https://docs.gptproto.com/docs/allapi/OpenAI/sora-2/
 * 
 * Requirements:
 * - GPTPROTO_API_KEY environment variable
 */

import { VideoAdapter, GenerationResult, TaskStatus, AdapterCapabilities, registerAdapter } from './index';
import { VideoShotSpec } from '@/types/shotSpec';
import { getVideoModelCapabilities, snapDuration } from '@/lib/modelCapabilities';
import * as fs from 'node:fs';
import * as path from 'node:path';

// =============================================================================
// Types
// =============================================================================

interface GptprotoCreateResponse {
    id: string;
    object: string;
    model: string;
    status: string;
    progress: number;
    created_at: number;
    size: string;
    seconds: string;
    quality: string;
}

interface GptprotoStatusResponse {
    id: string;
    object: string;
    status: 'queued' | 'pending' | 'running' | 'completed' | 'failed';
    model: string;
    progress: number;
    seconds: string;
    size: string;
    soraVideoUrl?: string;
    created_at: string;
    completed_at?: string;
    expires_at?: string;
    error?: {
        message: string;
        code?: string;
    };
}

// =============================================================================
// Configuration
// =============================================================================

interface GptprotoAdapterConfig {
    /** Adapter name for registration */
    adapterName: string;
    /** API model parameter (e.g., 'sora-2' or 'sora-2-pro') */
    apiModel: string;
    /** Capabilities model name for lookup */
    capabilitiesModel: string;
    /** Log prefix for debugging */
    logPrefix: string;
}

// =============================================================================
// Base Adapter Implementation
// =============================================================================

function createGptprotoAdapter(config: GptprotoAdapterConfig): VideoAdapter {
    const apiKey = process.env.GPTPROTO_API_KEY;
    const baseUrl = 'https://gptproto.com/v1/videos';

    return {
        name: config.adapterName,

        async generate(spec: VideoShotSpec): Promise<GenerationResult> {
            if (!apiKey) {
                return {
                    success: false,
                    error: 'GPTProto API key not configured. Set GPTPROTO_API_KEY environment variable.',
                };
            }

            try {
                const { inputs, parameters } = spec;

                // Use snapDuration to handle discrete duration values (4, 8, 12)
                const durationValue = snapDuration(config.capabilitiesModel, parameters.duration || 5);
                const seconds = String(durationValue);
                const size = '1280x720';

                // Build FormData for multipart upload
                const formData = new FormData();
                formData.append('model', config.apiModel);
                formData.append('prompt', inputs.positivePrompt);
                formData.append('seconds', seconds);
                formData.append('size', size);

                // Add image reference if available
                if (inputs.startImage) {
                    const imageBlob = await prepareImageBlob(inputs.startImage, config.logPrefix);
                    if (imageBlob) {
                        formData.append('input_reference', imageBlob, 'input_reference.png');
                    }
                }

                console.log(`[${config.logPrefix}] Generating video with params:`, {
                    model: config.apiModel,
                    seconds,
                    size,
                    hasInputReference: !!inputs.startImage,
                    promptLength: inputs.positivePrompt.length,
                });

                const response = await fetch(baseUrl, {
                    method: 'POST',
                    headers: { 'Authorization': apiKey },
                    body: formData,
                });

                if (!response.ok) {
                    const errorText = await response.text();
                    console.error(`[${config.logPrefix}] API error:`, response.status, errorText);
                    return {
                        success: false,
                        error: `GPTProto API error: ${response.status} - ${errorText}`,
                    };
                }

                const result = await response.json() as GptprotoCreateResponse;

                if (!result.id) {
                    return {
                        success: false,
                        error: 'No video ID returned from GPTProto API',
                    };
                }

                console.log(`[${config.logPrefix}] Video generation started, task ID:`, result.id);

                return {
                    success: true,
                    taskId: result.id,
                    metadata: {
                        model: config.capabilitiesModel,
                        seconds,
                        size,
                        status: result.status,
                    },
                };

            } catch (error) {
                console.error(`[${config.logPrefix}] Error:`, error);
                return {
                    success: false,
                    error: error instanceof Error ? error.message : 'Unknown error',
                };
            }
        },

        async checkStatus(taskId: string): Promise<TaskStatus> {
            if (!apiKey) {
                return { status: 'failed', error: 'API key not configured' };
            }

            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 30000);

                const url = `${baseUrl}/${taskId}`;

                const response = await fetch(url, {
                    method: 'GET',
                    headers: { 'Authorization': apiKey },
                    signal: controller.signal,
                }).finally(() => clearTimeout(timeoutId));

                if (!response.ok) {
                    const errorText = await response.text().catch(() => 'Unknown error');
                    console.error(`[${config.logPrefix}] Status check failed for task ${taskId}:`, response.status, errorText);
                    return {
                        status: 'failed',
                        error: `Status check failed: ${response.status} - ${errorText}`,
                    };
                }

                const result = await response.json() as GptprotoStatusResponse;

                console.log(`[${config.logPrefix}] Task ${taskId} status:`, result.status, `progress: ${result.progress}%`);

                switch (result.status) {
                    case 'queued':
                    case 'pending':
                        return { status: 'pending', progress: result.progress };
                    case 'running':
                        return { status: 'processing', progress: result.progress };
                    case 'completed':
                        if (!result.soraVideoUrl) {
                            return { status: 'failed', error: 'Video completed but no URL returned' };
                        }
                        console.log(`[${config.logPrefix}] Task ${taskId} completed, URL:`, result.soraVideoUrl);
                        return { status: 'completed', assetUrl: result.soraVideoUrl };
                    case 'failed':
                        return { status: 'failed', error: result.error?.message || 'Generation failed' };
                    default:
                        return { status: 'pending' };
                }

            } catch (error) {
                const isTimeout = error instanceof Error && error.name === 'AbortError';
                const errorMessage = isTimeout
                    ? 'API请求超时 (30秒)'
                    : (error instanceof Error ? error.message : 'Status check failed');

                console.error(`[${config.logPrefix}] Error checking status for task ${taskId}:`, errorMessage);

                if (isTimeout) {
                    return { status: 'pending' };
                }

                return { status: 'failed', error: errorMessage };
            }
        },

        getCapabilities(): AdapterCapabilities {
            const modelCaps = getVideoModelCapabilities(config.capabilitiesModel);
            return {
                supportsKeyframeConstraint: modelCaps.supportsStartFrame,
                supportsEndFrame: modelCaps.supportsEndFrame,
                maxDuration: modelCaps.maxDuration,
                minDuration: modelCaps.minDuration,
                supportedDurations: modelCaps.supportedDurations,
                asyncGeneration: modelCaps.asyncGeneration,
                resolutions: modelCaps.resolutions,
                supportedAspectRatios: modelCaps.supportedAspectRatios,
            };
        },
    };
}

// =============================================================================
// Helper Functions
// =============================================================================

async function prepareImageBlob(imagePath: string, logPrefix: string): Promise<Blob | null> {
    try {
        if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
            const response = await fetch(imagePath);
            if (!response.ok) {
                console.error(`[${logPrefix}] Failed to fetch image URL:`, imagePath);
                return null;
            }
            return await response.blob();
        }

        let absolutePath = imagePath;
        if (imagePath.startsWith('/') && !fs.existsSync(imagePath)) {
            absolutePath = path.join(process.cwd(), 'public', imagePath);
        }

        if (!fs.existsSync(absolutePath)) {
            console.error(`[${logPrefix}] Image not found:`, absolutePath);
            return null;
        }

        const buffer = fs.readFileSync(absolutePath);
        const ext = path.extname(absolutePath).toLowerCase();
        const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';

        return new Blob([buffer], { type: mimeType });

    } catch (error) {
        console.error(`[${logPrefix}] Failed to prepare image:`, error);
        return null;
    }
}

// =============================================================================
// Register Adapters
// =============================================================================

// GPTProto Sora 2
registerAdapter('gptproto-sora2', () => createGptprotoAdapter({
    adapterName: 'gptproto-sora2',
    apiModel: 'sora-2',
    capabilitiesModel: 'gptproto-sora-2',
    logPrefix: 'GptprotoSora2',
}));

// GPTProto Sora 2 Pro
registerAdapter('gptproto-sora2-pro', () => createGptprotoAdapter({
    adapterName: 'gptproto-sora2-pro',
    apiModel: 'sora-2-pro',
    capabilitiesModel: 'gptproto-sora-2-pro',
    logPrefix: 'GptprotoSora2Pro',
}));
