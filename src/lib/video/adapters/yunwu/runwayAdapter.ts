/**
 * Runway Video Adapter for Yunwu API
 * 
 * Integrates Runway Gen4 Turbo and Gen3a Turbo video generation models.
 * API Reference: https://yunwu.apifox.cn/api-247132317.md
 */

import { registerAdapter, type VideoAdapter, type GenerationResult, type TaskStatus, type AdapterCapabilities } from '../index';
import type { VideoShotSpec } from '@/types/shotSpec';
import { getVideoModelCapabilities } from '@/lib/modelCapabilities';
import { prepareImageForYunwu, getYunwuApiKey, truncateImageForLog, parseYunwuStatus } from './utils';

const ADAPTER_NAME = 'runway';
const API_ENDPOINT = 'https://yunwu.ai/runwayml/v1/image_to_video';

// Map aspect ratios to Runway's ratio format (width:height)
const ASPECT_RATIO_TO_RESOLUTION: Record<string, string> = {
    '16:9': '1280:768',
    '9:16': '768:1280',
    '1:1': '1024:1024',
} as const;

function mapAspectRatioToRunwayRatio(aspectRatio: string): string {
    return ASPECT_RATIO_TO_RESOLUTION[aspectRatio] || '1280:768';
}



export function createRunwayAdapter(): VideoAdapter {
    return {
        name: ADAPTER_NAME,

        async generate(spec: VideoShotSpec): Promise<GenerationResult> {
            try {
                const { inputs, parameters } = spec;

                // Runway requires a start image
                if (!inputs.startImage) {
                    return {
                        success: false,
                        error: 'Runway models require a start image (promptImage). Please provide an image.'
                    };
                }

                // Get API key
                const apiKey = getYunwuApiKey();

                // Prepare image in required format
                const promptImage = await prepareImageForYunwu(inputs.startImage, ADAPTER_NAME);

                // Map model ID
                const modelId = parameters.model === 'runway-gen3a-turbo' ? 'gen3a_turbo' : 'gen4_turbo';

                // Map aspect ratio to Runway's ratio format
                const aspectRatio = parameters.aspectRatio || '16:9';
                const ratio = mapAspectRatioToRunwayRatio(aspectRatio);

                // Build request payload
                const payload = {
                    promptImage,
                    model: modelId,
                    ratio,
                    promptText: inputs.positivePrompt || '',
                    duration: parameters.duration || 10,
                    seed: Math.floor(Math.random() * 4294967295) // Random seed
                };

                // Log request (with truncated image data)
                const safePayload = {
                    ...payload,
                    promptImage: truncateImageForLog(promptImage)
                };
                console.log(`[${ADAPTER_NAME}] Generating video:`, JSON.stringify(safePayload, null, 2));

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
                    console.error(`[${ADAPTER_NAME}] API Error:`, response.status, errorText);
                    return {
                        success: false,
                        error: `Runway API error: ${response.status} - ${errorText}`,
                    };
                }

                const result = await response.json();

                // The API returns: { id, prompt, state, created_at, ... }
                if (!result.id) {
                    return {
                        success: false,
                        error: `No task ID returned from Runway API`,
                        debug: { response: result }
                    };
                }

                return {
                    success: true,
                    taskId: result.id,
                    metadata: {
                        model: modelId,
                        state: result.state,
                    },
                };

            } catch (error) {
                console.error(`[${ADAPTER_NAME}] Generation Error:`, error);
                return {
                    success: false,
                    error: error instanceof Error ? error.message : 'Unknown error',
                };
            }
        },

        async checkStatus(taskId: string): Promise<TaskStatus> {
            try {
                const apiKey = getYunwuApiKey();

                // Status endpoint: GET /runwayml/v1/image_to_video/{taskId}
                const statusUrl = `${API_ENDPOINT}/${taskId}`;

                const response = await fetch(statusUrl, {
                    method: 'GET',
                    headers: {
                        'Authorization': `Bearer ${apiKey}`,
                        'Accept': 'application/json',
                    },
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

                // Log if completed without video URL
                if (parsedStatus.status === 'failed' && parsedStatus.error?.includes('video URL')) {
                    console.error(`[${ADAPTER_NAME}] Completed but no video URL found:`, data);
                }

                return parsedStatus;

            } catch (error) {
                console.error(`[${ADAPTER_NAME}] Status Check Error:`, error);
                return {
                    status: 'failed',
                    error: error instanceof Error ? error.message : 'Unknown error',
                };
            }
        },

        getCapabilities(modelName?: string): AdapterCapabilities {
            const modelId = modelName || 'runway-gen4-turbo';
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
            };
        },
    };
}

// Register both Runway model adapters
registerAdapter('runway-gen4-turbo', createRunwayAdapter);
registerAdapter('runway-gen3a-turbo', createRunwayAdapter);
