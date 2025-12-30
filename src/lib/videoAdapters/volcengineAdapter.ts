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
import * as fs from 'node:fs';
import * as path from 'node:path';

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
    private baseUrl = 'https://ark.cn-beijing.volces.com';

    constructor() {
        this.apiKey = process.env.VOLCENGINE_API_KEY;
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

            // Get model name first to check capabilities
            const modelName = this.getModelName(parameters.model);
            const capabilities = this.getCapabilities();
            
            // Clamp duration to supported range (4-12 seconds for 1-5-pro)
            // Ensure duration is an integer as API expects whole seconds
            let duration = parameters.duration || 5;
            duration = Math.max(capabilities.minDuration, Math.min(capabilities.maxDuration, duration));
            duration = Math.round(duration); // Ensure integer value
            
            // Build prompt text with --dur parameter
            // According to API docs, duration is specified via --dur N in the text prompt
            // Format: "prompt text --dur 5 --fps 24 ..."
            // The --dur parameter should be an integer (whole seconds)
            const promptText = `${inputs.positivePrompt} --dur ${duration}`;
            console.log(`[VolcengineAdapter] Prompt with --dur ${duration}: ${promptText.substring(0, 100)}...`);
            console.log(`[VolcengineAdapter] Using duration: ${duration}s (integer, clamped to ${capabilities.minDuration}-${capabilities.maxDuration}s) for model ${modelName}`);

            content.push({
                type: 'text',
                text: promptText,
            });

            // Add start frame image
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

            // Add end frame image if provided AND model supports it
            // Note: Only pro-fast model does NOT support last_frame constraint
            // Supported: 1-5-pro, 1-0-pro, 1-0-lite-i2v
            const supportsLastFrame = !modelName.includes('pro-fast');

            if (inputs.endImage && supportsLastFrame) {
                const endImageUrl = await this.prepareImageUrl(inputs.endImage);
                if (endImageUrl) {
                    console.log(`[VolcengineAdapter] Using end frame constraint: ${endImageUrl.substring(0, 60)}...`);
                    content.push({
                        type: 'image_url',
                        image_url: { url: endImageUrl },
                        role: 'last_frame',
                    });
                }
            } else if (inputs.endImage) {
                console.log(`[VolcengineAdapter] Model ${modelName} does not support last_frame, skipping end frame constraint`);
            } else {
                console.log(`[VolcengineAdapter] No end frame constraint provided`);
            }

            // Build request body (duration is already embedded in prompt text as --dur N)
            const requestBody: VolcengineCreateRequest = {
                model: modelName,
                content,
                // Note: duration is now embedded in the prompt text as --dur N
            };

            // Only add generate_audio for 1.5-pro model
            if (modelName.includes('1-5-pro') && volcParams?.style_preset === 'with_audio') {
                requestBody.generate_audio = true;
            }

            console.log('[VolcengineAdapter] Creating task with model:', requestBody.model);
            console.log('[VolcengineAdapter] Prompt:', (inputs.positivePrompt || '').substring(0, 100));
            // Log request body with truncated image data to avoid terminal spam
            const logSafeBody = {
                ...requestBody,
                content: requestBody.content.map(c =>
                    c.type === 'image_url'
                        ? { ...c, image_url: { url: c.image_url?.url?.substring(0, 60) + '...[truncated]' } }
                        : c
                )
            };
            console.log('[VolcengineAdapter] Request body:', JSON.stringify(logSafeBody, null, 2));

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

            console.log('[VolcengineAdapter] Task created:', result.id);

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
            const response = await fetch(`${this.baseUrl}/api/v3/contents/generations/tasks/${taskId}`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                },
            });

            if (!response.ok) {
                return {
                    status: 'failed',
                    error: `Status check failed: ${response.status}`,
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
                    console.log(`[DEBUG_FIX] Volcengine response content:`, JSON.stringify(result.content));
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
            return {
                status: 'failed',
                error: error instanceof Error ? error.message : 'Status check failed',
            };
        }
    }

    getCapabilities(): AdapterCapabilities {
        return {
            supportsKeyframeConstraint: true, // Volcengine supports start/end frame
            maxDuration: 12, // 1-5-pro supports 4-12 seconds
            minDuration: 4,  // 1-5-pro minimum is 4 seconds
            asyncGeneration: true, // Volcengine is async
            resolutions: ['480p', '720p'], // 1-5-pro supports 480p and 720p
        };
    }

    // ===========================================================================
    // Private Helpers
    // ===========================================================================

    private getModelName(model: string): string {
        // Map our model names to Volcengine model IDs
        switch (model) {
            case 'volcengine-seedance-1-5-pro':
                return 'doubao-seedance-1-5-pro-251215';  // Latest, supports audio + last_frame
            case 'volcengine-seedance-1-0-pro':
                return 'doubao-seedance-1-0-pro-250528';  // High quality, supports last_frame
            case 'volcengine-seedance-pro-fast':
            case 'volcengine-seedance-pro':
                return 'doubao-seedance-1-0-pro-fast-251015';  // Fast, no last_frame
            case 'volcengine-seedance-lite':
                return 'doubao-seedance-1-0-lite-i2v-250428';  // Lite, supports last_frame
            case 'volcengine-seedance':
            default:
                return 'doubao-seedance-1-5-pro-251215';  // Default to latest
        }
    }

    private async prepareImageUrl(imagePath: string): Promise<string | null> {
        // If it's already a URL, return as-is
        if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
            return imagePath;
        }

        // For local files, convert to base64 data URL
        try {
            let absolutePath = imagePath;
            if (imagePath.startsWith('/') && !fs.existsSync(imagePath)) {
                absolutePath = path.join(process.cwd(), 'public', imagePath);
            }

            if (!fs.existsSync(absolutePath)) {
                console.error('[VolcengineAdapter] Image not found:', absolutePath);
                return null;
            }

            const buffer = fs.readFileSync(absolutePath);
            const base64 = buffer.toString('base64');
            const ext = path.extname(absolutePath).toLowerCase();
            const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';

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
registerAdapter('volcengine-seedance-1-5-pro', () => new VolcengineAdapter());
registerAdapter('volcengine-seedance-1-0-pro', () => new VolcengineAdapter());
registerAdapter('volcengine-seedance-pro-fast', () => new VolcengineAdapter());
registerAdapter('volcengine-seedance-pro', () => new VolcengineAdapter());
registerAdapter('volcengine-seedance-lite', () => new VolcengineAdapter());

