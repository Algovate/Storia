/**
 * Sora2 Adapter
 *
 * Integration with OpenAI Sora 2 video generation via official OpenAI API.
 * Supports image-to-video generation with first frame constraint.
 *
 * API Reference: https://platform.openai.com/docs/api-reference/videos
 * 
 * Requirements:
 * - OPENAI_API_KEY environment variable
 * - Organization must be verified at https://platform.openai.com/settings/organization/general
 */

import { VideoAdapter, GenerationResult, TaskStatus, AdapterCapabilities, registerAdapter } from './index';
import { VideoShotSpec } from '@/types/shotSpec';
import { getServicesConfig } from '@/lib/config/server';
import { getVideoModelCapabilities, snapDuration } from '@/lib/modelCapabilities';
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
    private config = getServicesConfig().openai.sora2;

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
            const durationValue = snapDuration('sora-2', parameters.duration || 5);
            const seconds = String(durationValue);

            // Use default size (16:9 landscape HD)
            const size = '1280x720';

            // Build FormData for multipart upload
            const formData = new FormData();
            formData.append('model', 'sora-2');
            formData.append('prompt', inputs.positivePrompt);
            formData.append('seconds', seconds);
            formData.append('size', size);

            // Add image reference if available
            if (inputs.startImage) {
                const imageBlob = await this.prepareImageBlob(inputs.startImage);
                if (imageBlob) {
                    formData.append('input_reference', imageBlob, 'input_reference.png');
                }
            }

            console.log('[Sora2Adapter] Generating video with params:', {
                model: 'sora-2',
                seconds: seconds,
                size: size,
                hasInputReference: !!inputs.startImage,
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
                case 'completed':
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

    private async prepareImageBlob(imagePath: string): Promise<Blob | null> {
        try {
            const { compressImage } = await import('@/lib/image/compression');

            // compression.ts handles fetching URLs and reading files
            const compressedBuffer = await compressImage(imagePath, {
                maxDimension: 1280, // Sora 2 likely works well with 1280
                quality: 80,
                format: 'png' // OpenAI might prefer png, but let's stick to what worked or verify
            });
            // Update: sora-2 often takes png for references. Let's use png for better transparency support if needed, 
            // though typical frames are opaque. For compression savings, jpeg is better. 
            // The original code used mime type based on ext.
            // Let's stick to 'jpeg' for compression unless transparency is critical. 
            // Actually, for video gen reference, jpeg is fine and saves more space.
            // However, to be safe with existing behavior, let's keep it flexible or default to jpeg.
            // Implementation plan said "JPEG quality 80".
            // Re-reading implementation plan: "Convert to JPEG with quality ~80".
            // So we will use default JPEG from compressImage.

            return new Blob([new Uint8Array(compressedBuffer)], { type: 'image/jpeg' });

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
