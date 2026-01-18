
import { registerAdapter, type VideoAdapter, type GenerationResult, type TaskStatus, type AdapterCapabilities } from '../index';
import type { VideoShotSpec } from '@/types/shotSpec';
import { getVideoModelCapabilities } from '@/lib/modelCapabilities';
import { YunwuClient } from './client';
import { logVideoRequest, type VideoRequestInfo, type FormDataField, type ImageInfo } from '@/lib/cli/utils/videoRequestLogger';
import { getSizeForAspectRatio } from '@/lib/video/utils/resolutionResolver';
import * as fs from 'fs';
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
 */
function parseDataUriImage(dataUri: string, defaultFilename: string): { buffer: Buffer; info: ImageInfo } | null {
    const matches = dataUri.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
        return null;
    }

    const buffer = Buffer.from(matches[2], 'base64');
    const base64Data = matches[2];
    const size = Math.round((base64Data.length * 3) / 4);
    const mimeType = matches[1];
    const source = dataUri.length > 100 ? `${dataUri.substring(0, 100)}...` : dataUri;

    return {
        buffer,
        info: {
            field: 'input_reference',
            filename: defaultFilename,
            size,
            mimeType,
            source,
        },
    };
}

/**
 * Converts a URL path to buffer and returns image info
 */
function parseUrlPathImage(urlPath: string, urlPathToBuffer: (path: string) => Buffer | null, defaultFilename: string): { buffer: Buffer; info: ImageInfo } | null {
    const buffer = urlPathToBuffer(urlPath);
    if (!buffer) {
        return null;
    }

    return {
        buffer,
        info: {
            field: 'input_reference',
            filename: path.basename(urlPath) || defaultFilename,
            size: buffer.length,
            mimeType: 'image/jpeg',
            source: urlPath,
        },
    };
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

                // Helper function to convert URL path to Buffer
                const urlPathToBuffer = (urlPath: string): Buffer | null => {
                    if (urlPath.startsWith('http://') || urlPath.startsWith('https://')) {
                        return null; // Don't handle HTTP URLs here
                    }
                    
                    // Handle public path like /images/...
                    if (urlPath.startsWith('/')) {
                        const publicPath = path.resolve(process.cwd(), 'public', urlPath.replace(/^\/+/, ''));
                        if (fs.existsSync(publicPath)) {
                            try {
                                return fs.readFileSync(publicPath);
                            } catch (error) {
                                console.error(`[${ADAPTER_NAME}] Failed to read file: ${publicPath}`, error);
                                return null;
                            }
                        }
                    }
                    
                    return null;
                };

                // Handle Reference Image or Start Image (Multipart)
                // For OpenAI model, always use multipart. For others, only if data URI
                const isStartImageData = inputs.startImage?.startsWith('data:') ?? false;
                const isRefImageData = inputs.characterReferenceUrl?.startsWith('data:') ?? false;
                
                // Check if we have URL paths that need conversion (for OpenAI model)
                const startImageUrlPath = inputs.startImage && !isStartImageData && !inputs.startImage?.startsWith('http') 
                    ? inputs.startImage : null;
                const refImageUrlPath = inputs.characterReferenceUrl && !isRefImageData && !inputs.characterReferenceUrl?.startsWith('http')
                    ? inputs.characterReferenceUrl : null;

                // Determine if we should use multipart:
                // 1. If we have data URI images (any model)
                // 2. If OpenAI model has local/URL path images (non-HTTP)
                const shouldUseMultipart = (isStartImageData || isRefImageData) || 
                                          (isOpenAIModel && (startImageUrlPath || refImageUrlPath || isStartImageData || isRefImageData));

                if (shouldUseMultipart) {
                    console.log(`[${ADAPTER_NAME}] Using multipart upload${isOpenAIModel ? ' (yunwu-sora-2-openai requires multipart)' : ' (Data URI detected)'}...`);

                    // Sora models only support one reference image (input_reference)
                    // Priority: characterReferenceUrl > startImage
                    // Both map to input_reference field, not separate fields
                    const imageBuffers: { referenceImage?: Buffer } = {};
                    const imageInfos: ImageInfo[] = [];

                    // Process reference image with priority: characterReferenceUrl > startImage
                    let referenceProcessed = false;

                    // Try characterReferenceUrl first (priority)
                    if (isRefImageData && inputs.characterReferenceUrl) {
                        const result = parseDataUriImage(inputs.characterReferenceUrl, 'reference_image.jpg');
                        if (result) {
                            imageBuffers.referenceImage = result.buffer;
                            imageInfos.push(result.info);
                            referenceProcessed = true;
                        }
                    } else if (refImageUrlPath) {
                        const result = parseUrlPathImage(refImageUrlPath, urlPathToBuffer, 'reference_image.jpg');
                        if (result) {
                            imageBuffers.referenceImage = result.buffer;
                            imageInfos.push(result.info);
                            referenceProcessed = true;
                        }
                    }

                    // Fallback to startImage if no characterReferenceUrl
                    if (!referenceProcessed) {
                        if (isStartImageData && inputs.startImage) {
                            const result = parseDataUriImage(inputs.startImage, 'start_image.jpg');
                            if (result) {
                                imageBuffers.referenceImage = result.buffer;
                                imageInfos.push(result.info);
                            }
                        } else if (startImageUrlPath) {
                            const result = parseUrlPathImage(startImageUrlPath, urlPathToBuffer, 'start_image.jpg');
                            if (result) {
                                imageBuffers.referenceImage = result.buffer;
                                imageInfos.push(result.info);
                            }
                        }
                    }

                    const aspectRatio = parameters.aspectRatio || '16:9';
                    const size = getSizeForAspectRatio(aspectRatio);
                    const style = ((vendorParams as Record<string, unknown>)?.style as string | undefined) || DEFAULT_STYLE;
                    const duration = snapDurationUp(parameters.model, parameters.duration || 5);
                    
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
                const aspectRatio = parameters.aspectRatio || '16:9';
                const size = getSizeForAspectRatio(aspectRatio);
                const duration = snapDurationUp(parameters.model, parameters.duration || 5);
                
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
