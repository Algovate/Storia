/**
 * Runway Video Adapter for Yunwu API
 * 
 * Integrates Runway Gen4 Turbo and Gen3a Turbo video generation models.
 * API Reference: https://yunwu.apifox.cn/api-247132317.md
 */

import { registerAdapter, type VideoAdapter, type GenerationResult, type TaskStatus, type AdapterCapabilities } from '../index';
import type { VideoShotSpec } from '@/types/shotSpec';
import { getVideoModelCapabilities } from '@/lib/modelCapabilities';
import * as path from 'path';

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

/**
 * Parse data URI and return base64 data with MIME type
 */
function parseDataUri(dataUri: string): { mimeType: string; base64Data: string } | null {
    const matches = dataUri.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
        return null;
    }
    return {
        mimeType: matches[1],
        base64Data: matches[2]
    };
}

/**
 * Convert URL path or data URI to Runway's required format
 * Runway requires: HTTPS URL or data URI format
 */
async function prepareImageForRunway(imagePath: string): Promise<string> {
    // If already a data URI, return as-is
    if (imagePath.startsWith('data:')) {
        return imagePath;
    }

    // If HTTPS URL, return as-is
    if (imagePath.startsWith('https://')) {
        return imagePath;
    }

    // If local path, need to convert to data URI
    if (imagePath.startsWith('/') || imagePath.startsWith('file://')) {
        const fs = await import('fs').catch(() => null);
        if (!fs) {
            throw new Error(`[${ADAPTER_NAME}] Cannot read local files in browser environment`);
        }

        const filePath = imagePath.startsWith('file://')
            ? imagePath.replace('file://', '')
            : path.resolve(process.cwd(), 'public', imagePath.replace(/^\/+/, ''));

        if (!fs.existsSync(filePath)) {
            throw new Error(`[${ADAPTER_NAME}] Image file not found: ${filePath}`);
        }

        const buffer = fs.readFileSync(filePath);
        const base64 = buffer.toString('base64');

        // Determine MIME type from extension
        const ext = path.extname(filePath).toLowerCase();
        const mimeType = ext === '.png' ? 'image/png'
            : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg'
                : ext === '.webp' ? 'image/webp'
                    : 'image/jpeg'; // default

        return `data:${mimeType};base64,${base64}`;
    }

    throw new Error(`[${ADAPTER_NAME}] Unsupported image path format: ${imagePath}`);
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
                const apiKey = process.env.YUNWU_API_KEY;
                if (!apiKey) {
                    return {
                        success: false,
                        error: 'YUNWU_API_KEY environment variable not set.'
                    };
                }

                // Prepare image in required format
                const promptImage = await prepareImageForRunway(inputs.startImage);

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
                    promptImage: promptImage.length > 100
                        ? `${promptImage.substring(0, 50)}... [truncated ${promptImage.length} chars]`
                        : promptImage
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
                const apiKey = process.env.YUNWU_API_KEY;
                if (!apiKey) {
                    return { status: 'failed', error: 'YUNWU_API_KEY not set' };
                }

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

                // Parse state from response
                // Expected states: pending, processing, completed, failed
                let status: TaskStatus['status'] = 'processing';
                let progress = 0;
                let assetUrl: string | undefined;
                let errorMessage: string | undefined;

                switch (data.state?.toLowerCase()) {
                    case 'pending':
                    case 'queued':
                        status = 'pending';
                        progress = 5;
                        break;
                    case 'processing':
                    case 'running':
                        status = 'processing';
                        progress = data.progress || 50;
                        break;
                    case 'success':
                    case 'succeeded':
                    case 'completed':
                        status = 'completed';
                        progress = 100;
                        // Video URL might be in different fields
                        assetUrl = data.video || data.video_url || data.original_video_url;
                        if (!assetUrl) {
                            console.error(`[${ADAPTER_NAME}] Completed but no video URL found:`, data);
                            return { status: 'failed', error: 'Completed but no video URL found' };
                        }
                        break;
                    case 'failed':
                    case 'failure':
                        status = 'failed';
                        errorMessage = data.error_message || data.fail_reason || 'Generation failed';
                        break;
                    default:
                        console.warn(`[${ADAPTER_NAME}] Unknown state '${data.state}' for task:`, taskId);
                        status = 'processing';
                        progress = 25;
                }

                return {
                    status,
                    progress,
                    assetUrl,
                    error: errorMessage,
                };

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
