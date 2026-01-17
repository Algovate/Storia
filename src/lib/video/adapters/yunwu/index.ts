
import { VideoAdapter, GenerationResult, TaskStatus, AdapterCapabilities, registerAdapter } from '../index';
import { VideoShotSpec } from '@/types/shotSpec';
import { getVideoModelCapabilities } from '@/lib/modelCapabilities';
import { YunwuClient } from './client';

const ADAPTER_NAME = 'yunwu-sora-2';
const CLIENT = new YunwuClient();

export function createYunwuAdapter(): VideoAdapter {
    return {
        name: ADAPTER_NAME,

        async generate(spec: VideoShotSpec): Promise<GenerationResult> {
            try {
                const { inputs, parameters } = spec;

                // Map Aspect Ratio to Orientation
                let orientation: 'landscape' | 'portrait' | 'square' = 'landscape';
                if (parameters.aspectRatio === '9:16') orientation = 'portrait';
                else if (parameters.aspectRatio === '1:1') orientation = 'square';
                else if (parameters.aspectRatio === '16:9') orientation = 'landscape';

                // Prepare params
                const modelMapping: Record<string, string> = {
                    'yunwu-sora-2': 'sora-2',
                    'yunwu-sora-2-openai': 'sora-2-all',
                    'yunwu-sora-2-storyboard': 'sora-2',
                };
                const modelId = modelMapping[parameters.model] || 'sora-2';

                // Handle Reference Image or Start Image (Multipart) if present as Data URI
                const isStartImageData = inputs.startImage && inputs.startImage.startsWith('data:');
                const isRefImageData = inputs.characterReferenceUrl && inputs.characterReferenceUrl.startsWith('data:');

                if (isStartImageData || isRefImageData) {
                    console.log(`[${ADAPTER_NAME}] Detected Data URI image inputs. using multipart upload...`);

                    const imageBuffers: { referenceImage?: Buffer; startImage?: Buffer } = {};

                    // Process Start Image
                    if (isStartImageData) {
                        const matches = inputs.startImage!.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
                        if (matches && matches.length === 3) {
                            imageBuffers.startImage = Buffer.from(matches[2], 'base64');
                        }
                    }

                    // Process Reference Image
                    if (isRefImageData) {
                        const matches = inputs.characterReferenceUrl!.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
                        if (matches && matches.length === 3) {
                            imageBuffers.referenceImage = Buffer.from(matches[2], 'base64');
                        }
                    }

                    const params = {
                        model: modelId,
                        prompt: inputs.positivePrompt,
                        duration: parameters.duration,
                        orientation: orientation,
                        size: "1280x720", // Explicitly set to 720p as requested (1289x720 interprets to standard 720p 16:9)
                    };

                    // Pass as object to match new signature
                    const response = await CLIENT.generateVideoMultipart(params, imageBuffers);
                    if (!response.id) {
                        return {
                            success: false,
                            error: `Yunwu API (Multipart) failed to return task ID. Status: ${response.status}`
                        };
                    }
                    return { success: true, taskId: response.id };
                }

                // Standard JSON generation (No Image or URL-based)
                const params = {
                    model: modelId,
                    prompt: inputs.positivePrompt,
                    images: inputs.startImage && !inputs.startImage.startsWith('data:') ? [inputs.startImage] : [], // Only include if it's a URL, not a data URI
                    duration: parameters.duration,
                    orientation: orientation,
                    size: "1280x720", // Explicitly set to 720p as requested (1289x720 interprets to standard 720p 16:9)
                };

                const response = await CLIENT.generateVideo(params);

                if (!response.id) {
                    return {
                        success: false,
                        error: `Yunwu API failed to return task ID. Status: ${response.status}`
                    };
                }

                return {
                    success: true,
                    taskId: response.id,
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
                const response = await CLIENT.checkStatus(taskId);

                let status: TaskStatus['status'] = 'processing';
                switch (response.status) {
                    case 'success': status = 'completed'; break;
                    case 'failed': status = 'failed'; break;
                    case 'pending': status = 'pending'; break;
                    default: status = 'processing'; break;
                }

                return {
                    status,
                    assetUrl: response.video_url,
                    progress: response.progress,
                    error: response.error_message,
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
            // Use the shared model capabilities logic which reads from models.yaml
            const modelId = modelName || 'yunwu-sora-2';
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

// Register the adapter for both variants
registerAdapter('yunwu-sora-2', createYunwuAdapter);
registerAdapter('yunwu-sora-2-openai', createYunwuAdapter);
registerAdapter('yunwu-sora-2-storyboard', createYunwuAdapter);
