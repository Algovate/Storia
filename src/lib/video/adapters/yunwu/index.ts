
import { registerAdapter, type VideoAdapter, type GenerationResult, type TaskStatus, type AdapterCapabilities } from '../index';
import type { VideoShotSpec } from '@/types/shotSpec';
import { getVideoModelCapabilities } from '@/lib/modelCapabilities';
import { YunwuClient } from './client';
import { logVideoRequest, type VideoRequestInfo, type FormDataField, type ImageInfo } from '@/lib/cli/utils/videoRequestLogger';
import { getSizeForAspectRatio } from '@/lib/video/utils/resolutionResolver';
import * as path from 'path';
import { collectReferenceImageUrls } from '../utils/referenceInputs';

const ADAPTER_NAME = 'yunwu';
const CLIENT = new YunwuClient();

// Default style for Yunwu API
const DEFAULT_STYLE = 'anime';

/**
 * Snap duration up to the next supported discrete value (ceil behavior)
 * For Yunwu models with [4, 8, 12]:
 * - 5s -> 8s (up)
 * - 8s -> 8s (exact match)
 * - 9s -> 12s (up)
 * - 12s+ -> 12s (max)
 */
function snapDurationUp(modelName: string, requestedDuration: number): number {
    const caps = getVideoModelCapabilities(modelName);

    // Clamp to min/max first
    const clampedDuration = Math.max(caps.minDuration, Math.min(caps.maxDuration, requestedDuration));

    // If model has discrete supported durations, round up to the next one
    if (caps.supportedDurations && caps.supportedDurations.length > 0) {
        // Sort durations (should already be sorted, but ensure)
        const sortedDurations = [...caps.supportedDurations].sort((a, b) => a - b);

        // Find first supported duration that is >= requested duration
        // If not found (shouldn't happen after clamping), fallback to max
        return sortedDurations.find(d => d >= clampedDuration) ?? sortedDurations[sortedDurations.length - 1];
    }

    return Math.round(clampedDuration);
}

/**
 * Convert aspect ratio string to orientation type
 */
function aspectRatioToOrientation(aspectRatio?: string): 'landscape' | 'portrait' | 'square' {
    switch (aspectRatio) {
        case '9:16': return 'portrait';
        case '1:1': return 'square';
        case '16:9':
        default: return 'landscape';
    }
}

/**
 * Parses a data URI (base64) and returns buffer and image info
 * Automatically resizes to Sora's standard reference image size (1280x720)
 */
async function parseDataUriImage(dataUri: string, defaultFilename: string): Promise<{ buffer: Buffer; info: ImageInfo } | null> {
    const matches = dataUri.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
        return null;
    }

    const buffer = Buffer.from(matches[2], 'base64');
    const source = dataUri.length > 100 ? `${dataUri.substring(0, 100)}...` : dataUri;

    // Base image info (will be updated after resize)
    const baseImageInfo: Omit<ImageInfo, 'size' | 'mimeType'> = {
        field: 'input_reference',
        filename: defaultFilename,
        source,
    };

    // Resize to Sora's standard reference image size (1280x720)
    const { resizeImageBufferToSora } = await import('../utils/imageResizer');
    const result = await resizeImageBufferToSora(buffer, baseImageInfo, ADAPTER_NAME);

    return {
        buffer: result.buffer,
        info: result.info,
    };
}

/**
 * Converts URL path to Buffer (supports HTTP URLs and local file paths)
 * Uses common image loader utility for consistency
 * For yunwu adapter, throws error if local file not found (strict validation)
 */
async function urlPathToBuffer(urlPath: string): Promise<Buffer | null> {
    try {
        const { loadImageBuffer } = await import('../utils/imageLoader');
        const buffer = await loadImageBuffer(urlPath, `[${ADAPTER_NAME}]`);

        if (!buffer && urlPath.startsWith('/')) {
            // For yunwu adapter, throw error if local file not found (strict validation)
            const publicPath = path.resolve(process.cwd(), 'public', urlPath.replace(/^\/+/, ''));
            throw new Error(
                `[${ADAPTER_NAME}] Reference image file not found: ${publicPath} (URL path: ${urlPath}). ` +
                `Please ensure the shot timeline grid image has been generated and saved.`
            );
        }

        return buffer;
    } catch (error) {
        // Re-throw if it's already our custom error
        if (error instanceof Error && error.message.includes(ADAPTER_NAME)) {
            throw error;
        }
        // Otherwise, return null for graceful handling
        return null;
    }
}

/**
 * Converts a URL path to buffer and returns image info
 * Automatically resizes to Sora's standard reference image size (1280x720)
 */
async function parseUrlPathImage(urlPath: string, defaultFilename: string): Promise<{ buffer: Buffer; info: ImageInfo } | null> {
    const buffer = await urlPathToBuffer(urlPath);
    if (!buffer) {
        return null;
    }

    // Base image info (will be updated after resize)
    const baseImageInfo: Omit<ImageInfo, 'size' | 'mimeType'> = {
        field: 'input_reference',
        filename: path.basename(urlPath) || defaultFilename,
        source: urlPath,
    };

    // Resize to Sora's standard reference image size (1280x720)
    const { resizeImageBufferToSora } = await import('../utils/imageResizer');
    const result = await resizeImageBufferToSora(buffer, baseImageInfo, ADAPTER_NAME);

    return {
        buffer: result.buffer,
        info: result.info,
    };
}

/**
 * Process reference image with priority: characterReferenceUrl > startImage
 * 
 * Note: For Sora models (supports_start_frame: false), all images are used as reference images
 * for style/character consistency, NOT as start frames to control the first frame of video.
 * 
 * Returns image buffer and info if successfully processed, null otherwise
 */
async function processReferenceImage(
    characterReferenceUrl: string | undefined,
    startImage: string | undefined
): Promise<{ buffer: Buffer; info: ImageInfo } | null> {
    const isRefImageData = characterReferenceUrl?.startsWith('data:') ?? false;
    const isStartImageData = startImage?.startsWith('data:') ?? false;

    // Priority 1: characterReferenceUrl (data URI)
    if (isRefImageData && characterReferenceUrl) {
        return await parseDataUriImage(characterReferenceUrl, 'reference_image.jpg');
    }

    // Priority 2: characterReferenceUrl (URL path)
    if (characterReferenceUrl && !isRefImageData) {
        return await parseUrlPathImage(characterReferenceUrl, 'reference_image.jpg');
    }

    // Priority 3: startImage (data URI)
    if (isStartImageData && startImage) {
        return await parseDataUriImage(startImage, 'start_image.jpg');
    }

    // Priority 4: startImage (URL path)
    if (startImage && !isStartImageData) {
        return await parseUrlPathImage(startImage, 'start_image.jpg');
    }

    return null;
}

// Map model names to upstream model IDs
const MODEL_MAPPING: Record<string, string> = {
    'yunwu-sora-2': 'sora-2',
    'yunwu-sora-2-openai': 'sora-2-all',
    'yunwu-sora-2-storyboard': 'sora-2',
    'yunwu-grok': 'grok-video-3-15s',
    'sora-2-all': 'sora-2-all', // Handle resolved ID
    'grok-video-3': 'grok-video-3',
    'grok-video-3-15s': 'grok-video-3-15s',
} as const;

// Models that require multipart upload (OpenAI wrapper)
const OPENAI_MODELS = new Set(['yunwu-sora-2-openai', 'sora-2-all']);

function getUpstreamModelId(modelName: string): string {
    const upstreamModelId = MODEL_MAPPING[modelName];
    if (!upstreamModelId) {
        const supportedModels = Object.keys(MODEL_MAPPING).join(', ');
        throw new Error(`[${ADAPTER_NAME}] Unsupported Yunwu model: "${modelName}". Supported models: ${supportedModels}`);
    }
    return upstreamModelId;
}

export function createYunwuAdapter(): VideoAdapter {
    return {
        name: ADAPTER_NAME,

        async generate(spec: VideoShotSpec): Promise<GenerationResult> {
            try {
                const { inputs, parameters, vendorParams } = spec;

                const modelId = getUpstreamModelId(parameters.model);
                const isOpenAIModel = OPENAI_MODELS.has(parameters.model as string);
                const orientation = aspectRatioToOrientation(parameters.aspectRatio);

                // Common video parameters
                const aspectRatio = parameters.aspectRatio || '16:9';
                const size = getSizeForAspectRatio(aspectRatio);
                const duration = snapDurationUp(parameters.model, parameters.duration || 10);
                const style = ((vendorParams as Record<string, unknown>)?.style as string | undefined) || DEFAULT_STYLE;
                const referenceImages = collectReferenceImageUrls(inputs, { includeStartImage: true, limit: 5 });

                // Determine upload strategy
                const hasDataUri = inputs.startImage?.startsWith('data:') || inputs.characterReferenceUrl?.startsWith('data:');
                // OpenAI models require multipart; for others, use it only if data URI is present
                const shouldUseMultipart = hasDataUri || isOpenAIModel;

                if (shouldUseMultipart) {
                    console.log(`[${ADAPTER_NAME}] Using multipart upload${isOpenAIModel ? ' (OpenAI Model)' : ' (Data URI)'}...`);

                    const imageResult = await processReferenceImage(
                        inputs.characterReferenceUrl || undefined,
                        inputs.startImage || undefined
                    );

                    const imageBuffers: { referenceImage?: Buffer } = {};
                    if (imageResult) {
                        imageBuffers.referenceImage = imageResult.buffer;
                    }

                    const params = {
                        model: modelId,
                        prompt: inputs.positivePrompt,
                        duration,
                        orientation,
                        size,
                        watermark: false,
                        private: false,
                        style,
                        // Pass original aspect ratio for clarity, though Client handles it
                        aspectRatio
                    };

                    const response = await CLIENT.generateVideoMultipart(params, imageBuffers);
                    if (!response.id) {
                        return {
                            success: false,
                            error: `Yunwu API (Multipart) failed to return task ID. Status: ${response.status}`
                        };
                    }
                    return {
                        success: true,
                        taskId: response.id,
                        debug: {
                            provider: 'yunwu',
                            request: response.debugContext?.request,
                            response: response.debugContext?.response
                        }
                    };
                }

                // Standard JSON generation
                const params = {
                    model: modelId,
                    prompt: inputs.positivePrompt,
                    images: referenceImages.filter((url) => !url.startsWith('data:')),
                    duration,
                    orientation,
                    size,
                    aspectRatio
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
                    debug: {
                        provider: 'yunwu',
                        request: response.debugContext?.request,
                        response: response.debugContext?.response
                    }
                };

            } catch (error) {
                console.error(`[${ADAPTER_NAME}] Generation Error:`, error);
                const debugInfo = (error as any).debug;
                return {
                    success: false,
                    error: error instanceof Error ? error.message : 'Unknown error',
                    debug: debugInfo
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
registerAdapter('sora-2-all', createYunwuAdapter);
registerAdapter('yunwu-grok', createYunwuAdapter);
registerAdapter('grok-video-3', createYunwuAdapter);
registerAdapter('grok-video-3-15s', createYunwuAdapter);
