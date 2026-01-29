/**
 * Yunwu Veo Adapter
 * 
 * Integrates Google's Veo video generation models (Veo2, Veo3, Veo3.1).
 * API Reference: https://yunwu.apifox.cn/api-311044999.md
 * 
 * Features:
 * - Text-to-video (T2V) and Image-to-video (I2V)
 * - Automatic audio generation (Veo3+)
 * - Chinese prompt enhancement
 * - Support for aspect ratios (Veo3+)
 */

import { registerAdapter, type VideoAdapter, type GenerationResult, type TaskStatus, type AdapterCapabilities } from '../index';
import type { VideoShotSpec } from '@/types/shotSpec';
import { getVideoModelCapabilities } from '@/lib/modelCapabilities';
import { prepareImageForYunwu, getYunwuApiKey, truncateImageForLog, parseYunwuStatus } from './utils';

const ADAPTER_NAME_PREFIX = 'yunwu-veo';
const API_ENDPOINT = 'https://yunwu.ai/v1/video/create';
const STATUS_ENDPOINT = 'https://yunwu.ai/v1/video/query';

/**
 * Map adapter model names to API model IDs
 * Examples:
 * - yunwu-veo2-fast -> veo2-fast
 * - yunwu-veo3.1-fast -> veo3.1-fast
 */
function mapToApiModelId(adapterModelName: string): string {
    return adapterModelName.replace('yunwu-', '');
}

/**
 * Check if model supports aspect ratio parameter (Veo3+ only)
 */
function supportsAspectRatio(modelId: string): boolean {
    return modelId.startsWith('veo3');
}



export function createVeoAdapter(modelName: string): VideoAdapter {
    const apiModelId = mapToApiModelId(modelName);

    return {
        name: modelName,

        async generate(spec: VideoShotSpec): Promise<GenerationResult> {
            try {
                const { inputs, parameters } = spec;

                // Get API key
                const apiKey = getYunwuApiKey();

                // Prepare images (if any)
                const images: string[] = [];
                if (inputs.startImage) {
                    const preparedImage = await prepareImageForYunwu(inputs.startImage, modelName);
                    images.push(preparedImage);
                }

                // Build request payload
                const payload: Record<string, unknown> = {
                    model: apiModelId,
                    prompt: inputs.positivePrompt || '',
                    enhance_prompt: true, // Enable Chinese to English translation
                };

                // Add images if present
                if (images.length > 0) {
                    payload.images = images;
                }

                // Add aspect ratio for Veo3+ models
                if (supportsAspectRatio(apiModelId) && parameters.aspectRatio) {
                    payload.aspect_ratio = parameters.aspectRatio;
                }

                // Log request (with truncated image data)
                const safePayload = {
                    ...payload,
                    images: images.length > 0
                        ? images.map(img => truncateImageForLog(img))
                        : undefined
                };
                console.log(`[${modelName}] Generating video:`, JSON.stringify(safePayload, null, 2));

                // Make API request
                const response = await fetch(API_ENDPOINT, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'Authorization': `Bearer ${apiKey}`,
                    },
                    body: JSON.stringify(payload),
                });

                if (!response.ok) {
                    const errorText = await response.text();
                    console.error(`[${modelName}] API Error:`, response.status, errorText);
                    return {
                        success: false,
                        error: `Veo API error: ${response.status} - ${errorText}`,
                    };
                }

                const result = await response.json();

                // API returns: { id, status, status_update_time, enhanced_prompt }
                if (!result.id) {
                    return {
                        success: false,
                        error: 'No task ID returned from Veo API',
                        debug: { response: result }
                    };
                }

                console.log(`[${modelName}] Task created: ${result.id}, status: ${result.status}`);
                if (result.enhanced_prompt) {
                    console.log(`[${modelName}] Enhanced prompt: ${result.enhanced_prompt}`);
                }

                return {
                    success: true,
                    taskId: result.id,
                    metadata: {
                        model: apiModelId,
                        status: result.status,
                        enhanced_prompt: result.enhanced_prompt,
                    },
                };

            } catch (error) {
                console.error(`[${modelName}] Generation Error:`, error);
                return {
                    success: false,
                    error: error instanceof Error ? error.message : 'Unknown error',
                };
            }
        },

        async checkStatus(taskId: string): Promise<TaskStatus> {
            try {
                const apiKey = getYunwuApiKey();

                // Status endpoint: POST /v1/video/query with { id: taskId }
                const response = await fetch(STATUS_ENDPOINT, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'Authorization': `Bearer ${apiKey}`,
                    },
                    body: JSON.stringify({ id: taskId }),
                });

                if (!response.ok) {
                    const errorText = await response.text();
                    return {
                        status: 'failed',
                        error: `Status check failed: ${response.status} - ${errorText}`
                    };
                }

                const data = await response.json();
                const parsedStatus = parseYunwuStatus(data);

                // Log if completed without video URL (now handled in parseYunwuStatus)
                if (parsedStatus.status === 'failed' && !parsedStatus.error?.includes('video URL')) {
                    console.error(`[${modelName}] Task failed:`, data);
                }

                return parsedStatus;

            } catch (error) {
                console.error(`[${modelName}] Status Check Error:`, error);
                return {
                    status: 'failed',
                    error: error instanceof Error ? error.message : 'Unknown error',
                };
            }
        },

        getCapabilities(modelName?: string): AdapterCapabilities {
            const modelId = modelName || this.name;
            const modelCaps = getVideoModelCapabilities(modelId);

            return {
                supportsKeyframeConstraint: modelCaps.supportsStartFrame,
                supportsEndFrame: modelCaps.supportsEndFrame,
                maxDuration: modelCaps.maxDuration,
                minDuration: modelCaps.minDuration,
                supportedDurations: modelCaps.supportedDurations,
                asyncGeneration: modelCaps.asyncGeneration,
                resolutions: modelCaps.resolutions,
                supportedAspectRatios: modelCaps.supportedAspectRatios,
                supportsAudio: modelCaps.supportsAudio,
            };
        },
    };
}

// Register Veo model adapters
const VEO_MODELS = [
    'yunwu-veo2-fast',
    'yunwu-veo3.1-fast',
    'yunwu-veo3.1-pro',
];

VEO_MODELS.forEach(modelName => {
    registerAdapter(modelName, () => createVeoAdapter(modelName));
});
