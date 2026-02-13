/**
 * Sora2 Adapter
 *
 * Integration with OpenAI Sora 2 video generation via official OpenAI API.
 * 
 * Important: Sora 2 models do NOT support start frames (supports_start_frame: false).
 * The input_reference field is used as a reference image for style/character consistency,
 * NOT to control the first frame of the generated video.
 *
 * API Reference: https://platform.openai.com/docs/api-reference/videos
 * 
 * Requirements:
 * - OPENAI_API_KEY environment variable
 * - Organization must be verified at https://platform.openai.com/settings/organization/general
 */

import { VideoAdapter, GenerationResult, TaskStatus, AdapterCapabilities, registerAdapter } from './index';
import { VideoShotSpec } from '@/types/shotSpec';
import { getProvidersConfig } from '@/lib/config/server';
import { getVideoModelCapabilities, snapDuration } from '@/lib/modelCapabilities';
import { logVideoRequest, type VideoRequestInfo, type FormDataField, type ImageInfo } from '@/lib/cli/utils/videoRequestLogger';
import { getSizeForAspectRatio } from '@/lib/video/utils/resolutionResolver';
import { collectReferenceImageUrls } from './utils/referenceInputs';
// import * as fs from 'node:fs';
// import * as path from 'node:path';

// =============================================================================
// Types
// =============================================================================

interface Sora2CreateResponse {
    id: string;
    status: string;
    created_at: number;
}

interface Sora2StatusResponse {
    id: string;
    status: 'pending' | 'running' | 'completed' | 'failed';
    output?: {
        video_url?: string;
        duration?: number;
    };
    error?: {
        message: string;
        code?: string;
    };
    created_at: number;
    completed_at?: number;
}

// =============================================================================
// Sora2 Adapter
// =============================================================================

export class Sora2Adapter implements VideoAdapter {
    name = 'sora2';

    private apiKey?: string;
    private baseUrl: string;
    private config = getProvidersConfig().openai.sora2;

    constructor() {
        this.apiKey = process.env.OPENAI_API_KEY;
        this.baseUrl = this.config.api_url;
    }

    async generate(spec: VideoShotSpec): Promise<GenerationResult> {
        if (!this.apiKey) {
            return {
                success: false,
                error: 'OpenAI API key not configured. Set OPENAI_API_KEY environment variable.',
            };
        }

        try {
            const { inputs, parameters } = spec;

            // Use snapDuration to handle discrete duration values (4, 8, 12 for Sora 2)
            const durationValue = snapDuration('sora-2', parameters.duration || 10);
            const seconds = String(durationValue);

            // Get resolution from config (with aspect ratio fallback)
            const aspectRatio = inputs.aspectRatio || '16:9';
            const size = getSizeForAspectRatio(aspectRatio);

            // Build FormData for multipart upload
            const formData = new FormData();
            formData.append('model', 'sora-2');
            formData.append('prompt', inputs.positivePrompt);
            formData.append('seconds', seconds);
            formData.append('size', size);

            // Track FormData fields for verbose logging
            const formDataFields: FormDataField[] = [
                { name: 'model', value: 'sora-2', type: 'text' },
                { name: 'prompt', value: inputs.positivePrompt, type: 'text' },
                { name: 'seconds', value: seconds, type: 'text' },
                { name: 'size', value: size, type: 'text' },
            ];

            const imageInfos: ImageInfo[] = [];

            // Add reference image if available
            // Note: Sora models (supports_start_frame: false) use input_reference as a reference image
            // for style/character consistency, NOT as a start frame to control the first frame of video
            const referenceImages = collectReferenceImageUrls(inputs, { includeStartImage: true, limit: 5 });
            const primaryReferenceImage = inputs.startImage || referenceImages[0];
            if (primaryReferenceImage) {
                const imageBlob = await this.prepareImageBlob(primaryReferenceImage);
                if (imageBlob) {
                    formData.append('input_reference', imageBlob, 'input_reference.png');
                    
                    // Extract image info for logging
                    const imageInfo: ImageInfo = {
                        field: 'input_reference',
                        filename: 'input_reference.png',
                        size: imageBlob.size,
                        mimeType: imageBlob.type,
                        source: primaryReferenceImage.length > 100 ? `${primaryReferenceImage.substring(0, 100)}...` : primaryReferenceImage,
                    };
                    imageInfos.push(imageInfo);
                    
                    formDataFields.push({
                        name: 'input_reference',
                        value: 'input_reference.png',
                        type: 'file',
                        fileInfo: {
                            filename: 'input_reference.png',
                            size: imageBlob.size,
                            mimeType: imageBlob.type,
                        },
                    });
                }
            }

            // Log video request in verbose mode
            if (typeof window === 'undefined') {
                // Only in Node.js environment (CLI context)
                try {
                    const { isVerbose } = await import('@/lib/cli/utils/logger');
                    if (isVerbose()) {
                        const requestInfo: VideoRequestInfo = {
                            adapter: 'Sora2Adapter',
                            model: 'sora-2',
                            provider: 'openai',
                            endpoint: this.baseUrl,
                            prompt: inputs.positivePrompt,
                            formData: {
                                fields: formDataFields,
                            },
                            images: imageInfos.length > 0 ? imageInfos : undefined,
                            duration: durationValue,
                            size,
                        };
                        logVideoRequest(requestInfo);
                    }
                } catch {
                    // Ignore if logger is not available (e.g., in non-CLI contexts)
                }
            }

            console.log('[Sora2Adapter] Generating video with params:', {
                model: 'sora-2',
                seconds: seconds,
                size: size,
                hasInputReference: !!primaryReferenceImage,
                referenceImageCount: referenceImages.length,
                promptLength: inputs.positivePrompt.length,
            });

            // Submit video generation request
            const response = await fetch(this.baseUrl, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                    // Note: Don't set Content-Type for FormData - browser will set it with boundary
                },
                body: formData,
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error('[Sora2Adapter] API error:', response.status, errorText);

                // Check for organization verification error
                if (response.status === 403 && errorText.includes('verified')) {
                    return {
                        success: false,
                        error: '需要先验证 OpenAI 组织。请访问 https://platform.openai.com/settings/organization/general 点击 "Verify Organization"',
                    };
                }

                return {
                    success: false,
                    error: `OpenAI Sora API error: ${response.status} - ${errorText}`,
                };
            }

            const result = await response.json() as Sora2CreateResponse;

            if (!result.id) {
                return {
                    success: false,
                    error: 'No video ID returned from OpenAI Sora API',
                };
            }

            console.log('[Sora2Adapter] Video generation started, task ID:', result.id);

            // Return task ID for async polling
            return {
                success: true,
                taskId: result.id,
                metadata: {
                    model: 'sora-2',
                    seconds: seconds,
                    size: size,
                    status: result.status,
                },
            };

        } catch (error) {
            console.error('[Sora2Adapter] Error:', error);
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
            };
        }
    }

    async checkStatus(taskId: string): Promise<TaskStatus> {
        if (!this.apiKey) {
            return {
                status: 'failed',
                error: 'API key not configured',
            };
        }

        try {
            // Add timeout to fetch (30 seconds)
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 30000);

            const url = `${this.baseUrl}/${taskId}`;

            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                },
                signal: controller.signal,
            }).finally(() => clearTimeout(timeoutId));

            if (!response.ok) {
                const errorText = await response.text().catch(() => 'Unknown error');
                console.error(`[Sora2Adapter] Status check failed for task ${taskId}:`, response.status, errorText);
                return {
                    status: 'failed',
                    error: `Status check failed: ${response.status} - ${errorText}`,
                };
            }

            const result = await response.json() as Sora2StatusResponse;

            // Map OpenAI Sora status to our status
            switch (result.status) {
                case 'pending':
                    return { status: 'pending' };
                case 'running':
                    return { status: 'processing' };
                case 'completed': {
                    // For completed tasks, fetch the video content URL
                    let videoUrl = result.output?.video_url;

                    // If no direct URL, try to get the content endpoint
                    if (!videoUrl) {
                        const contentUrl = `${this.baseUrl}/${taskId}/content`;
                        const contentResponse = await fetch(contentUrl, {
                            method: 'GET',
                            headers: {
                                'Authorization': `Bearer ${this.apiKey}`,
                            },
                        });

                        if (contentResponse.ok) {
                            // The content endpoint may return a redirect or the video data
                            videoUrl = contentResponse.url;
                        }
                    }

                    return {
                        status: 'completed',
                        assetUrl: videoUrl,
                    };
                }
                case 'failed':
                    return {
                        status: 'failed',
                        error: result.error?.message || 'Generation failed',
                    };
                default:
                    return { status: 'pending' };
            }

        } catch (error) {
            const isTimeout = error instanceof Error && error.name === 'AbortError';
            const errorMessage = isTimeout
                ? 'API请求超时 (30秒)'
                : (error instanceof Error ? error.message : 'Status check failed');

            console.error(`[Sora2Adapter] Error checking status for task ${taskId}:`, errorMessage);

            // Don't mark as failed on timeout - just return pending so we can retry
            if (isTimeout) {
                return {
                    status: 'pending',
                };
            }

            return {
                status: 'failed',
                error: errorMessage,
            };
        }
    }

    getCapabilities(modelName?: string): AdapterCapabilities {
        // Use capabilities registry
        const resolvedModel = modelName || 'sora-2';
        const modelCaps = getVideoModelCapabilities(resolvedModel);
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
    }

    // ===========================================================================
    // Private Helpers
    // ===========================================================================

    /**
     * Prepare image blob for Sora API upload
     * Automatically resizes to Sora's standard reference image size (1280x720)
     * This ensures grid images generated at higher resolutions (e.g., 2560x1440)
     * are properly scaled down to Sora's expected input size
     */
    private async prepareImageBlob(imagePath: string): Promise<Blob | null> {
        try {
            const { loadImageBuffer } = await import('./utils/imageLoader');
            const { resizeToSoraReference, DEFAULT_SORA_OPTIONS } = await import('@/lib/image/soraImageResizer');

            // Load image buffer
            const imageBuffer = await loadImageBuffer(imagePath, '[Sora2Adapter]');
            if (!imageBuffer) {
                return null;
            }

            // Resize to Sora reference size
            const resizedBuffer = await resizeToSoraReference(imageBuffer, {
                quality: DEFAULT_SORA_OPTIONS.quality,
                format: DEFAULT_SORA_OPTIONS.format,
            });

            return new Blob([new Uint8Array(resizedBuffer)], { type: 'image/jpeg' });

        } catch (error) {
            console.error('[Sora2Adapter] Failed to prepare image:', error);
            return null;
        }
    }
}

// =============================================================================
// Register Adapter
// =============================================================================

registerAdapter('sora2', () => new Sora2Adapter());
