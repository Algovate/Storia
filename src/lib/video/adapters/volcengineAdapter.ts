/**
 * Volcengine Adapter
 *
 * Integration with Volcengine/火山方舟 Seedance AI video generation.
 * Supports image-to-video with start/end frame keyframe constraint.
 *
 * API Reference: https://www.volcengine.com/docs/82379/1366799
 */

import { VideoAdapter, GenerationResult, TaskStatus, AdapterCapabilities, registerAdapter } from './index';
import { VideoShotSpec, VolcengineParams } from '@/types/shotSpec';
import { getProvidersConfig } from '@/lib/config/server';
import { getVideoModelCapabilities, snapDuration } from '@/lib/modelCapabilities';
import { logVideoRequest, type VideoRequestInfo, type ImageInfo } from '@/lib/cli/utils/videoRequestLogger';
// import * as fs from 'node:fs';
// import * as path from 'node:path';

// =============================================================================
// Types
// =============================================================================

interface VolcengineContent {
    type: 'text' | 'image_url';
    text?: string;
    image_url?: {
        url: string;
    };
    role?: 'first_frame' | 'last_frame';
}

interface VolcengineCreateRequest {
    model: string;
    content: VolcengineContent[];
    generate_audio?: boolean;
}

interface VolcengineCreateResponse {
    id: string;
    model: string;
    status: string;
    created_at: number;
}

interface VolcengineQueryResponse {
    id: string;
    model: string;
    status: 'queued' | 'running' | 'succeeded' | 'failed';
    content?: {
        video_url?: string;
    };
    error?: {
        message: string;
    };
    usage?: {
        completion_tokens: number;
        total_tokens: number;
    };
    created_at: number;
    updated_at: number;
}

// =============================================================================
// Volcengine Adapter
// =============================================================================

export class VolcengineAdapter implements VideoAdapter {
    name = 'volcengine-seedance';

    private apiKey?: string;
    private baseUrl: string;
    private config = getProvidersConfig().volcengine.video;

    constructor() {
        this.apiKey = process.env.VOLCENGINE_API_KEY;
        this.baseUrl = this.config.api_url;
    }

    async generate(spec: VideoShotSpec): Promise<GenerationResult> {
        if (!this.apiKey) {
            return {
                success: false,
                error: 'Volcengine API key not configured. Set VOLCENGINE_API_KEY environment variable.',
            };
        }

        try {
            const { inputs, parameters, vendorParams } = spec;
            const volcParams = vendorParams as VolcengineParams | undefined;

            // Build content array (multimodal format)
            const content: VolcengineContent[] = [];

            // Resolve capabilities using canonical/alias model key, not endpoint ID
            const modelKey = parameters.model;
            const modelName = this.getModelName(modelKey);
            const modelCaps = getVideoModelCapabilities(modelKey);

            // Use snapDuration to handle min/max and discrete values
            const duration = snapDuration(modelKey, parameters.duration || 10);

            // Build prompt text with --dur parameter
            // According to API docs, duration is specified via --dur N in the text prompt
            // Format: "prompt text --dur 5 --fps 24 ..."
            // The --dur parameter should be an integer (whole seconds)
            const promptText = `${inputs.positivePrompt} --dur ${duration}`;

            content.push({
                type: 'text',
                text: promptText,
            });

            // Add start frame image if provided
            if (inputs.startImage) {
                const startImageUrl = await this.prepareImageUrl(inputs.startImage);
                if (!startImageUrl) {
                    return {
                        success: false,
                        error: `Failed to prepare start image: ${inputs.startImage}`,
                    };
                }
                content.push({
                    type: 'image_url',
                    image_url: { url: startImageUrl },
                    role: 'first_frame',
                });
            }

            // Add end frame image if provided AND model supports it
            // Using capabilities registry instead of hardcoded check
            if (inputs.endImage && modelCaps.supportsEndFrame) {
                const endImageUrl = await this.prepareImageUrl(inputs.endImage);
                if (endImageUrl) {
                    content.push({
                        type: 'image_url',
                        image_url: { url: endImageUrl },
                        role: 'last_frame',
                    });
                }
            }

            // Build request body (duration is already embedded in prompt text as --dur N)
            const requestBody: VolcengineCreateRequest = {
                model: modelName,
                content,
                // Note: duration is now embedded in the prompt text as --dur N
            };

            // Only add generate_audio if model supports it
            // Default to false (silent) unless explicitly requested via 'with_audio'
            if (modelCaps.supportsAudio) {
                if (volcParams?.style_preset === 'with_audio') {
                    requestBody.generate_audio = true;
                } else {
                    requestBody.generate_audio = false;
                }
            }

            // Log video request in verbose mode (before sending)
            if (typeof window === 'undefined') {
                try {
                    const { isVerbose } = await import('@/lib/cli/utils/logger');
                    if (isVerbose()) {
                        // Extract image info from content
                        const imageInfos: ImageInfo[] = [];
                        content.forEach((item) => {
                            if (item.type === 'image_url' && item.image_url) {
                                const url = item.image_url.url;
                                const role = item.role || 'unknown';

                                // Try to extract size from data URI
                                let size: number | undefined;
                                let mimeType: string | undefined;
                                if (url.startsWith('data:')) {
                                    const match = url.match(/^data:([^;]+);base64,(.+)$/);
                                    if (match) {
                                        mimeType = match[1];
                                        const base64Data = match[2];
                                        size = Math.round((base64Data.length * 3) / 4);
                                    }
                                }

                                imageInfos.push({
                                    field: role === 'first_frame' ? 'startImage' : role === 'last_frame' ? 'endImage' : 'image',
                                    source: url.length > 100 ? `${url.substring(0, 100)}...` : url,
                                    size,
                                    mimeType,
                                });
                            }
                        });

                        const requestInfo: VideoRequestInfo = {
                            adapter: 'VolcengineAdapter',
                            model: modelName,
                            provider: 'volcengine',
                            endpoint: `${this.baseUrl}/api/v3/contents/generations/tasks`,
                            prompt: inputs.positivePrompt, // Original prompt (not including --dur)
                            jsonBody: {
                                model: modelName,
                                content: content.map((item) => {
                                    // Simplify content for display
                                    if (item.type === 'text') {
                                        return { type: 'text', text: item.text?.substring(0, 200) + (item.text && item.text.length > 200 ? '...' : '') };
                                    }
                                    if (item.type === 'image_url') {
                                        return { type: 'image_url', role: item.role, url: item.image_url?.url?.substring(0, 100) + '...' };
                                    }
                                    return item;
                                }),
                                ...(requestBody.generate_audio ? { generate_audio: true } : {}),
                            },
                            images: imageInfos.length > 0 ? imageInfos : undefined,
                            duration,
                            otherParams: requestBody.generate_audio ? { generate_audio: true } : undefined,
                        };
                        logVideoRequest(requestInfo);
                    }
                } catch {
                    // Ignore if logger is not available
                }
            }

            // Submit task
            const response = await fetch(`${this.baseUrl}/api/v3/contents/generations/tasks`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.apiKey}`,
                },
                body: JSON.stringify(requestBody),
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error('[VolcengineAdapter] API error:', response.status, errorText);
                return {
                    success: false,
                    error: `Volcengine API error: ${response.status} - ${errorText}`,
                };
            }

            const result = await response.json() as VolcengineCreateResponse;

            if (!result.id) {
                return {
                    success: false,
                    error: 'No task ID returned from Volcengine API',
                };
            }

            // Return task ID for async polling
            return {
                success: true,
                taskId: result.id,
                metadata: {
                    model: requestBody.model,
                    status: result.status,
                    created_at: result.created_at,
                },
            };

        } catch (error) {
            console.error('[VolcengineAdapter] Error:', error);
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

            const url = `${this.baseUrl}/api/v3/contents/generations/tasks/${taskId}`;

            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                },
                signal: controller.signal,
            }).finally(() => clearTimeout(timeoutId));

            if (!response.ok) {
                const errorText = await response.text().catch(() => 'Unknown error');
                console.error(`[VolcengineAdapter] Status check failed for task ${taskId}:`, response.status, errorText);
                return {
                    status: 'failed',
                    error: `Status check failed: ${response.status} - ${errorText}`,
                };
            }

            const result = await response.json() as VolcengineQueryResponse;

            // Map Volcengine status to our status
            switch (result.status) {
                case 'queued':
                    return { status: 'pending' };
                case 'running':
                    return { status: 'processing' };
                case 'succeeded':
                    return {
                        status: 'completed',
                        assetUrl: result.content?.video_url,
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

            console.error(`[VolcengineAdapter] Error checking status for task ${taskId}:`, errorMessage);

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
        // Resolve model name: use provided modelName, or default to 'volcengine-seedance'
        const resolvedModel = modelName || 'volcengine-seedance';
        // Get capabilities for the actual model being used
        const modelCaps = getVideoModelCapabilities(resolvedModel);
        return {
            supportsKeyframeConstraint: modelCaps.supportsStartFrame,
            supportsEndFrame: modelCaps.supportsEndFrame,
            maxDuration: modelCaps.maxDuration,
            minDuration: modelCaps.minDuration,
            asyncGeneration: modelCaps.asyncGeneration,
            resolutions: modelCaps.resolutions,
            supportsAudio: modelCaps.supportsAudio,
        };
    }

    // ===========================================================================
    // Private Helpers
    // ===========================================================================

    private getModelName(model: string): string {
        // Map our model names to Volcengine model IDs from config
        switch (model) {
            case 'volcengine-seedance-1-5-pro':
            case 'seedance-1-5-pro':
                return this.config.models.seedance_1_5_pro;
            case 'volcengine-seedance-pro-fast':
            case 'seedance-pro-fast':
                return this.config.models.seedance_pro_fast;
            case 'volcengine-seedance-1-0-pro':
            case 'seedance-1-0-pro':
                return this.config.models.seedance_1_0_pro;
            case 'volcengine-seedance':
            default:
                return this.config.models.seedance_1_5_pro;
        }
    }

    private async prepareImageUrl(imagePath: string): Promise<string | null> {
        // If it's already a URL, return as-is
        if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
            return imagePath;
        }

        // For local files, convert to base64 data URL with compression
        try {
            const { compressImage } = await import('@/lib/image/compression');

            // compression.ts handles file reading and path resolution
            const compressedBuffer = await compressImage(imagePath, {
                maxDimension: 1280, // Volcengine likely works best with standard HD resolution limits
                quality: 80,
                format: 'jpeg'
            });

            const base64 = compressedBuffer.toString('base64');
            const mimeType = 'image/jpeg'; // We force jpeg in compression

            return `data:${mimeType};base64,${base64}`;

        } catch (error) {
            console.error('[VolcengineAdapter] Failed to prepare image:', error);
            return null;
        }
    }
}

// =============================================================================
// Register Adapter
// =============================================================================

registerAdapter('volcengine-seedance', () => new VolcengineAdapter());
registerAdapter('seedance', () => new VolcengineAdapter()); // Alias
registerAdapter('volcengine-seedance-1-5-pro', () => new VolcengineAdapter());
registerAdapter('seedance-1-5-pro', () => new VolcengineAdapter()); // Alias
registerAdapter('volcengine-seedance-pro-fast', () => new VolcengineAdapter());
registerAdapter('seedance-pro-fast', () => new VolcengineAdapter()); // Alias
registerAdapter('volcengine-seedance-1-0-pro', () => new VolcengineAdapter());
registerAdapter('seedance-1-0-pro', () => new VolcengineAdapter()); // Alias
