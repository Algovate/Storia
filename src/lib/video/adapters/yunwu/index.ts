
import { registerAdapter, type VideoAdapter, type GenerationResult, type TaskStatus, type AdapterCapabilities } from '../index';
import type { VideoShotSpec } from '@/types/shotSpec';
import { getVideoModelCapabilities } from '@/lib/modelCapabilities';
import { YunwuClient } from './client';
import { logVideoRequest, type VideoRequestInfo, type FormDataField, type ImageInfo } from '@/lib/cli/utils/videoRequestLogger';
import { getSizeForAspectRatio } from '@/lib/video/utils/resolutionResolver';
import * as path from 'path';

const ADAPTER_NAME = 'yunwu-sora-2';
const CLIENT = new YunwuClient();

// Default style for Yunwu API
const DEFAULT_STYLE = 'anime';

/**
 * Snap duration up to the next supported discrete value (ceil behavior)
 * For yunwu-sora-2 with [4, 8, 12]:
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

export function createYunwuAdapter(): VideoAdapter {
    return {
        name: ADAPTER_NAME,

        async generate(spec: VideoShotSpec): Promise<GenerationResult> {
            try {
                const { inputs, parameters, vendorParams } = spec;

                // Map model names to upstream model IDs
                const MODEL_MAPPING: Record<string, string> = {
                    'yunwu-sora-2': 'sora-2',
                    'yunwu-sora-2-openai': 'sora-2-all',
                    'yunwu-sora-2-storyboard': 'sora-2',
                } as const;

                const modelId = MODEL_MAPPING[parameters.model] || 'sora-2';
                const isOpenAIModel = parameters.model === 'yunwu-sora-2-openai';
                const orientation = aspectRatioToOrientation(parameters.aspectRatio);

                // Common video parameters
                const aspectRatio = parameters.aspectRatio || '16:9';
                const size = getSizeForAspectRatio(aspectRatio);
                const duration = snapDurationUp(parameters.model, parameters.duration || 5);
                const style = ((vendorParams as Record<string, unknown>)?.style as string | undefined) || DEFAULT_STYLE;

                // Determine if we should use multipart upload
                // OpenAI model always uses multipart; others use multipart only for data URIs
                const hasDataUri = inputs.startImage?.startsWith('data:') || inputs.characterReferenceUrl?.startsWith('data:');
                const hasImageUrl = !!(inputs.startImage || inputs.characterReferenceUrl);
                const shouldUseMultipart = hasDataUri || (isOpenAIModel && hasImageUrl);

                if (shouldUseMultipart) {
                    console.log(`[${ADAPTER_NAME}] Using multipart upload${isOpenAIModel ? ' (yunwu-sora-2-openai requires multipart)' : ' (Data URI detected)'}...`);

                    // Process reference image with priority: characterReferenceUrl > startImage
                    // Note: For Sora models, these are reference images (not start frames)
                    // Images are automatically resized to Sora's standard reference size (1280x720)
                    const imageResult = await processReferenceImage(
                        inputs.characterReferenceUrl,
                        inputs.startImage
                    );

                    const imageBuffers: { referenceImage?: Buffer } = {};
                    const imageInfos: ImageInfo[] = [];

                    if (imageResult) {
                        imageBuffers.referenceImage = imageResult.buffer;
                        imageInfos.push(imageResult.info);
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
                    };

                    // Log video request in verbose mode (before sending)
                    if (typeof window === 'undefined') {
                        try {
                            const { isVerbose } = await import('@/lib/cli/utils/logger');
                            if (isVerbose()) {
                                const formDataFields: FormDataField[] = [
                                    { name: 'model', value: modelId, type: 'text' },
                                    { name: 'prompt', value: inputs.positivePrompt, type: 'text' },
                                    { name: 'seconds', value: String(params.duration || 5), type: 'text' },
                                    { name: 'aspect_ratio', value: params.orientation === 'portrait' ? '9:16' : params.orientation === 'square' ? '1:1' : '16:9', type: 'text' },
                                    { name: 'size', value: params.size, type: 'text' },
                                    { name: 'watermark', value: String(params.watermark ?? false), type: 'text' },
                                    { name: 'private', value: String(params.private ?? false), type: 'text' },
                                    { name: 'style', value: params.style || DEFAULT_STYLE, type: 'text' },
                                ];
                                
                                // Add image fields
                                imageInfos.forEach((img) => {
                                    formDataFields.push({
                                        name: img.field,
                                        value: img.filename || img.field,
                                        type: 'file',
                                        fileInfo: {
                                            filename: img.filename,
                                            size: img.size,
                                            mimeType: img.mimeType,
                                        },
                                    });
                                });
                                
                                const requestInfo: VideoRequestInfo = {
                                    adapter: 'YunwuAdapter',
                                    model: modelId,
                                    provider: 'yunwu',
                                    endpoint: 'https://yunwu.ai/v1/videos',
                                    prompt: inputs.positivePrompt,
                                    formData: { fields: formDataFields },
                                    images: imageInfos.length > 0 ? imageInfos : undefined,
                                    duration: params.duration,
                                    size: params.size,
                                    aspectRatio: params.orientation === 'portrait' ? '9:16' : params.orientation === 'square' ? '1:1' : '16:9',
                                };
                                logVideoRequest(requestInfo);
                            }
                        } catch {
                            // Ignore if logger is not available
                        }
                    }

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
                    images: inputs.startImage && !inputs.startImage.startsWith('data:') ? [inputs.startImage] : [],
                    duration,
                    orientation,
                    size,
                };

                // Log video request in verbose mode (before sending)
                if (typeof window === 'undefined') {
                    try {
                        const { isVerbose } = await import('@/lib/cli/utils/logger');
                        if (isVerbose()) {
                            const imageInfos: ImageInfo[] = [];
                            if (params.images && params.images.length > 0) {
                                params.images.forEach((imgUrl) => {
                                    imageInfos.push({
                                        field: 'image_url',
                                        source: imgUrl.length > 100 ? `${imgUrl.substring(0, 100)}...` : imgUrl,
                                    });
                                });
                            }
                            
                            const requestInfo: VideoRequestInfo = {
                                adapter: 'YunwuAdapter',
                                model: modelId,
                                provider: 'yunwu',
                                endpoint: 'https://yunwu.ai/v1/video/create',
                                prompt: inputs.positivePrompt,
                                jsonBody: {
                                    model: params.model,
                                    prompt: params.prompt,
                                    image_url: params.images?.[0],
                                    duration: params.duration,
                                    aspect_ratio: params.orientation === 'portrait' ? '9:16' : params.orientation === 'square' ? '1:1' : '16:9',
                                    size: params.size,
                                },
                                images: imageInfos.length > 0 ? imageInfos : undefined,
                                duration: params.duration,
                                size: params.size,
                                aspectRatio: params.orientation === 'portrait' ? '9:16' : params.orientation === 'square' ? '1:1' : '16:9',
                            };
                            logVideoRequest(requestInfo);
                        }
                    } catch {
                        // Ignore if logger is not available
                    }
                }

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
