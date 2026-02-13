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
    code: string;
    message: string;
    data: {
        task_id: string;
        action: string;
        status: 'PENDING' | 'QUEUED' | 'SUBMITTED' | 'PROCESSING' | 'IN_PROGRESS' | 'SUCCESS' | 'FAILED' | 'FAILURE' | 'CANCELLED';
        fail_reason?: string;
        submit_time: number;
        start_time: number;
        finish_time?: number;
        progress: string; // e.g. "100%"
        data: {
            original_video_url?: string;
            aspect_ratio?: string;
            audio?: boolean;
            duration?: number;
            model?: string;
            prompt?: string;
            resolution?: string;
            [key: string]: any; // Allow other fields
        };
    };
}

export function applyInputSourcesToApimartPayload(
    payload: Record<string, unknown>,
    spec: VideoShotSpec
): Record<string, unknown> {
    const multimodalSources = [
        ...(spec.inputs.referenceVideoClips || []),
        ...(spec.inputs.referenceAudioClips || []),
    ].filter(Boolean);

    if (multimodalSources.length > 0 && !payload.input_source) {
        return {
            ...payload,
            input_source: multimodalSources,
        };
    }

    return payload;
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
            const rawPayload = await this.buildPayload(spec);
            const payload = applyInputSourcesToApimartPayload(rawPayload, spec);

            // Log request summary (avoid logging large image data)
            // Log request summary with sanitized payload
            const safePayload = { ...payload };
            if (safePayload.image_urls && Array.isArray(safePayload.image_urls)) {
                safePayload.image_urls = safePayload.image_urls.map((url: string) =>
                    url.length > 100 ? `${url.substring(0, 50)}... [truncated ${url.length} chars]` : url
                );
            }
            // Safely handle other potential large fields
            ['input_reference', 'input_source'].forEach(field => {
                if (safePayload[field] && Array.isArray(safePayload[field])) {
                    safePayload[field] = safePayload[field].map((url: string) =>
                        typeof url === 'string' && url.length > 100 ? `${url.substring(0, 50)}... [truncated ${url.length} chars]` : url
                    );
                } else if (typeof safePayload[field] === 'string' && safePayload[field].length > 100) {
                    safePayload[field] = `${safePayload[field].substring(0, 50)}... [truncated ${safePayload[field].length} chars]`;
                }
            });

            console.log(`[${this.name}] Generating video:`, JSON.stringify(safePayload, null, 2));


            // Log for CLI
            if (typeof window === 'undefined') {
                try {
                    const logger = await import('@/lib/cli/utils/logger');
                    if (logger.isVerbose()) {
                        const payloadModel = typeof payload.model === 'string' ? payload.model : this.name;
                        const payloadPrompt = typeof payload.prompt === 'string' ? payload.prompt : '';
                        const payloadDuration = typeof payload.duration === 'number' ? payload.duration : undefined;
                        const payloadAspectRatio = typeof payload.aspect_ratio === 'string' ? payload.aspect_ratio : '16:9';
                        const requestInfo: VideoRequestInfo = {
                            adapter: this.constructor.name,
                            model: payloadModel,
                            provider: 'apimart',
                            endpoint: this.config.api_url,
                            prompt: payloadPrompt,
                            formData: {
                                fields: Object.keys(payload).map(key => ({
                                    name: key,
                                    value: typeof payload[key] === 'object' ? JSON.stringify(payload[key]) : String(payload[key]),
                                    type: 'text'
                                }))
                            },
                            duration: payloadDuration,
                            size: getSizeForAspectRatio(payloadAspectRatio),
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

            const response_json = await response.json() as ApimartStatusResponse;
            const task_data = response_json.data;

            if (!task_data) {
                return { status: 'failed', error: 'Invalid status response format' };
            }

            // Parse progress percentage string to number (e.g. "100%" -> 100)
            const progressStr = task_data.progress || '0%';
            const progressNum = parseInt(progressStr.replace('%', ''), 10) || 0;

            switch (task_data.status) {
                case 'PENDING':
                case 'QUEUED':
                case 'SUBMITTED':
                    return { status: 'processing', progress: Math.max(progressNum, 5) };
                case 'PROCESSING':
                case 'IN_PROGRESS':
                    return { status: 'processing', progress: Math.max(progressNum, 10) };
                case 'SUCCESS':
                    // Video URL is in nested data.data.original_video_url
                    const videoUrl = task_data.data?.original_video_url;
                    if (videoUrl) {
                        return {
                            status: 'completed',
                            assetUrl: videoUrl,
                            progress: 100
                        };
                    }
                    console.error(`[${this.name}] Task succeeded but no video URL found:`, task_data.task_id);
                    return { status: 'failed', error: 'Completed but no video URL found' };
                case 'FAILED':
                case 'FAILURE':
                    return {
                        status: 'failed',
                        error: task_data.fail_reason || 'Generation failed'
                    };
                case 'CANCELLED':
                    return { status: 'failed', error: 'Task was cancelled' };
                default:
                    console.warn(`[${this.name}] Unknown status '${task_data.status}' for task:`, taskId);
                    return { status: 'pending', progress: progressNum };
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
