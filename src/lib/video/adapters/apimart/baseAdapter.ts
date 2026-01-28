/**
 * Base Apimart Adapter
 * 
 * Shared logic for all Apimart video generation adapters.
 */

import { VideoAdapter, GenerationResult, TaskStatus, AdapterCapabilities } from '../index';
import { VideoShotSpec } from '@/types/shotSpec';
import { logVideoRequest, type VideoRequestInfo } from '@/lib/cli/utils/videoRequestLogger';
import { getSizeForAspectRatio } from '@/lib/video/utils/resolutionResolver';
import { getVideoModelCapabilities } from '@/lib/modelCapabilities';

// Types for API Responses
export interface ApimartCreateResponse {
    code: number;
    data: {
        status: string;
        task_id: string;
    }[];
}

export interface ApimartStatusResponse {
    code: number;
    data: {
        status: 'submitted' | 'processing' | 'succeeded' | 'failed';
        task_id: string;
        output?: {
            video_url: string;
        };
        error?: string;
    };
}

export abstract class BaseApimartAdapter implements VideoAdapter {
    abstract name: string;

    // Abstract config getter to be implemented by subclasses
    protected abstract get config(): { api_url: string } | undefined;

    // Abstract methods to be implemented by subclasses
    protected abstract buildPayload(spec: VideoShotSpec): Promise<any>;

    protected get apiKey() {
        return process.env.APIMART_API_KEY;
    }

    async generate(spec: VideoShotSpec): Promise<GenerationResult> {
        if (!this.config) {
            return {
                success: false,
                error: `${this.name} configuration missing.`,
            };
        }

        if (!this.apiKey) {
            return {
                success: false,
                error: 'APIMART_API_KEY environment variable not set.',
            };
        }

        try {
            const payload = await this.buildPayload(spec);

            // Log request
            console.log(`[${this.name}] Generating video:`, {
                ...payload,
                prompt: payload.prompt ? payload.prompt.substring(0, 50) + '...' : '(no prompt)',
            });

            // Log for CLI
            if (typeof window === 'undefined') {
                try {
                    const logger = await import('@/lib/cli/utils/logger');
                    if (logger.isVerbose()) {
                        const requestInfo: VideoRequestInfo = {
                            adapter: this.constructor.name,
                            model: payload.model,
                            provider: 'apimart',
                            endpoint: this.config.api_url,
                            prompt: payload.prompt,
                            formData: {
                                fields: Object.keys(payload).map(key => ({
                                    name: key,
                                    value: typeof payload[key] === 'object' ? JSON.stringify(payload[key]) : String(payload[key]),
                                    type: 'text'
                                }))
                            },
                            duration: payload.duration,
                            size: getSizeForAspectRatio(payload.aspect_ratio || '16:9'),
                        };
                        logVideoRequest(requestInfo);
                    }
                } catch { }
            }

            const response = await fetch(this.config.api_url, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                const errorText = await response.text();
                // Check specifically for balance error to give better feedback
                if (errorText.includes('balance') || response.status === 402) {
                    console.error(`[${this.name}] Insufficient Balance:`, errorText);
                } else {
                    console.error(`[${this.name}] API Error:`, response.status, errorText);
                }

                return {
                    success: false,
                    error: `Apimart API error: ${response.status} - ${errorText}`,
                };
            }

            const result = await response.json() as ApimartCreateResponse;

            if (!result.data || result.data.length === 0 || !result.data[0].task_id) {
                return {
                    success: false,
                    error: `No task ID returned from ${this.name} API`,
                    debug: { response: result as unknown as Record<string, unknown> }
                };
            }

            const taskData = result.data[0];

            return {
                success: true,
                taskId: taskData.task_id,
                metadata: {
                    model: payload.model,
                    status: taskData.status,
                },
            };

        } catch (error) {
            console.error(`[${this.name}] Adapter Error:`, error);
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
            };
        }
    }

    async checkStatus(taskId: string): Promise<TaskStatus> {
        if (!this.config || !this.apiKey) {
            return { status: 'failed', error: 'Apimart configuration missing' };
        }

        try {
            const statusUrl = `${this.config.api_url}/${taskId}`;

            const response = await fetch(statusUrl, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                },
            });

            if (!response.ok) {
                const errorText = await response.text();
                return { status: 'failed', error: `Status check failed: ${response.status} - ${errorText}` };
            }

            const result = await response.json() as ApimartStatusResponse;

            const data = result.data;
            if (!data) {
                return { status: 'failed', error: 'Invalid status response format' };
            }

            switch (data.status) {
                case 'submitted':
                case 'processing':
                    return { status: 'processing' };
                case 'succeeded':
                    if (data.output?.video_url) {
                        return {
                            status: 'completed',
                            assetUrl: data.output.video_url
                        };
                    }
                    return { status: 'failed', error: 'Completed but no video URL found' };
                case 'failed':
                    return { status: 'failed', error: data.error || 'Generation failed' };
                default:
                    return { status: 'pending' };
            }

        } catch (error) {
            console.error(`[${this.name}] Status Check Error:`, error);
            return {
                status: 'failed',
                error: error instanceof Error ? error.message : 'Unknown error',
            };
        }
    }

    getCapabilities(modelName?: string): AdapterCapabilities {
        const resolvedModel = modelName || this.name;
        const modelCaps = getVideoModelCapabilities(resolvedModel as any);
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
}
