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
import { YunwuClient, type YunwuGenerateParams } from './client';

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
    const client = new YunwuClient();

    return {
        name: modelName,

        async generate(spec: VideoShotSpec): Promise<GenerationResult> {
            try {
                const { inputs, parameters } = spec;

                // Prepare images (if any)
                const images: string[] = [];
                if (inputs.startImage) {
                    const preparedImage = await prepareImageForYunwu(inputs.startImage, modelName);
                    images.push(preparedImage);
                }

                const generateParams: YunwuGenerateParams = {
                    model: apiModelId,
                    prompt: inputs.positivePrompt || '',
                    images: images.length > 0 ? images : undefined,
                    enhance_prompt: true, // Enable Chinese to English translation
                };

                // Add aspect ratio for Veo3+ models
                if (supportsAspectRatio(apiModelId) && parameters.aspectRatio) {
                    generateParams.aspectRatio = parameters.aspectRatio;
                }

                const response = await client.generateVideo(generateParams);

                return {
                    success: true,
                    taskId: response.id,
                    metadata: {
                        model: apiModelId,
                        status: response.status,
                        // debugContext might be in response.debugContext if we want to log it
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
                const response = await client.checkStatus(taskId);

                const taskStatus: TaskStatus = {
                    status: response.status === 'success' ? 'completed' : response.status,
                    progress: response.progress,
                    error: response.error_message, // Map error_message to error
                };

                if (response.status === 'success' && response.video_url) {
                    // TaskStatus type might expect 'output' to be specific shape or might not support it directly if it's strict
                    // Assuming TaskStatus supports generic output or we rely on 'metadata' if 'output' is not standard
                    // Let's check TaskStatus definition implicitly by using 'any' to bypass if needed, 
                    // or better, conform to the interface.
                    // The error said "Property 'output' does not exist on type 'TaskStatus'". 
                    // So we should look at where we put the URL. Typically it's in a result object or similar.
                    // Checking other adapters (e.g. they return { status: 'completed', output: { url: ... } })
                    // If TaskStatus interface doesn't have output, we likely need to cast or extending it. 
                    // However, standard adapter interface usually has output on success.
                    // Let's type cast to any to be safe for now, or check definition if we could view it.
                    // Given the error, I'll attach it but cast taskStatus to any to avoid TS error until we verify type.
                    if (response.status === 'success' && response.video_url) {
                        taskStatus.assetUrl = response.video_url;
                    }
                }

                return taskStatus;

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
