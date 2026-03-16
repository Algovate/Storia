
import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';
import { getSizeForAspectRatio } from '@/lib/video/utils/resolutionResolver';

const API_ENDPOINTS = {
    GENERATE: "https://yunwu.ai/v1/video/create",
    CHECK_STATUS: "https://yunwu.ai/v1/video/query",
    DOWNLOAD_CONTENT: "https://yunwu.ai/v1/videos",
};

// Default values for Yunwu API
const DEFAULT_STYLE = 'anime';

export interface YunwuGenerateParams {
    prompt: string;
    images?: string[];
    duration?: number;
    orientation?: 'landscape' | 'portrait' | 'square';
    size?: string; // allow '1920x1080', '1280x720' etc.
    model?: string;
    aspectRatio?: string; // e.g. '16:9'
    watermark?: boolean;
    private?: boolean;
    style?: string;
    enhance_prompt?: boolean;
}

export interface YunwuGenerateResponse {
    id: string; // "sora-2:task_..."
    status: string;
    debugContext?: {
        request: Record<string, unknown>;
        response: Record<string, unknown>;
    };
}

export interface YunwuStatusResponse {
    task_id: string;
    status: 'pending' | 'processing' | 'success' | 'failed';
    progress?: number;
    video_url?: string;
    error_message?: string;
}

// Configuration Strategy Pattern
type SizeStrategy = 'large-preset' | 'explicit-resolution' | 'veo-fast' | 'veo-pro' | 'grok';

interface YunwuModelConfig {
    upstreamId: string;
    sizeStrategy: SizeStrategy;
    defaultDuration: number;
}

export const YUNWU_MODELS: Record<string, YunwuModelConfig> = {
    'sora-2': {
        upstreamId: 'sora-2',
        sizeStrategy: 'large-preset',
        defaultDuration: 5
    },
    'sora-2-all': {
        upstreamId: 'sora-2-all',
        sizeStrategy: 'explicit-resolution',
        defaultDuration: 5
    },
    'veo2-fast': {
        upstreamId: 'veo2-fast',
        sizeStrategy: 'veo-fast',
        defaultDuration: 5
    },
    'veo3.1-fast': {
        upstreamId: 'veo3.1-fast',
        sizeStrategy: 'veo-fast',
        defaultDuration: 5
    },
    'veo3.1-pro': {
        upstreamId: 'veo3.1-pro',
        sizeStrategy: 'veo-pro',
        defaultDuration: 5
    },
    'grok-video-3': {
        upstreamId: 'grok-video-3',
        sizeStrategy: 'grok',
        defaultDuration: 5
    },
    'grok-video-3-15s': {
        upstreamId: 'grok-video-3-15s',
        sizeStrategy: 'grok',
        defaultDuration: 15
    }
};

export class YunwuClient {
    private apiKey: string;

    constructor(apiKey?: string) {
        this.apiKey = apiKey || "";
    }

    private getHeaders() {
        const key = this.apiKey || process.env.YUNWU_API_KEY || "";
        return {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${key}`,
            'Accept': 'application/json'
        };
    }

    private log(type: string, data: unknown, endpoint: string = API_ENDPOINTS.GENERATE) {
        try {
            const logPath = path.join(process.cwd(), 'yunwu_debug_log.json');
            fs.appendFileSync(logPath, JSON.stringify({
                timestamp: new Date().toISOString(),
                type,
                endpoint,
                data
            }, null, 2) + '\n,\n');
        } catch { }
    }

    private createDebugError(message: string, provider: string, request: unknown, response: unknown): Error {
        const error = new Error(message);
        (error as any).debug = {
            provider,
            request,
            response
        };
        return error;
    }

    private resolveModelConfig(requestedModel: string | undefined, defaultModel: string): YunwuModelConfig {
        const modelKey = requestedModel || defaultModel;
        const modelConfig = YUNWU_MODELS[modelKey];
        if (!modelConfig) {
            const supportedModels = Object.keys(YUNWU_MODELS).join(', ');
            throw new Error(`[YunwuClient] Unsupported model "${modelKey}". Supported models: ${supportedModels}`);
        }
        return modelConfig;
    }

    async generateVideo(params: YunwuGenerateParams): Promise<YunwuGenerateResponse> {
        // 1. Resolve Model Configuration
        const requestedModel = params.model;
        const modelConfig = this.resolveModelConfig(requestedModel, 'sora-2');

        // 2. Build Base Request
        const data: Record<string, unknown> = {
            model: modelConfig.upstreamId,
            prompt: params.prompt,
            image_url: params.images && params.images.length > 0 ? params.images[0] : undefined,
            duration: params.duration || modelConfig.defaultDuration,
            aspect_ratio: params.orientation === 'portrait' ? '9:16' :
                params.orientation === 'square' ? '1:1' : '16:9',
            enhance_prompt: params.enhance_prompt,
            watermark: false,
            private: true
        };

        // 3. Apply Size Strategy
        if (modelConfig.sizeStrategy === 'explicit-resolution') {
            data.size = getSizeForAspectRatio(data.aspect_ratio as string);
            if (data.aspect_ratio === '1:1') data.size = "1024x1024";
        } else if (modelConfig.sizeStrategy === 'veo-fast' || modelConfig.sizeStrategy === 'veo-pro') {
            // Veo models typically don't use the 'size' or 'image_url' parameter in the same way as Sora
            // We use 'images' array for Veo if input image exists
            if (params.images && params.images.length > 0) {
                delete data.image_url;
                data.images = params.images;
            }
            // Remove fields that Veo might not support if needed, but 'size' is usually ignored or accepted
        } else if (modelConfig.sizeStrategy === 'grok') {
            data.size = "720P"; // Grok requires 720P currently
            if (params.images && params.images.length > 0) {
                delete data.image_url;
                data.images = params.images;
            }
            // Add custom mode flag if it's not present
            if (typeof data.prompt === 'string' && !data.prompt.includes('--mode=')) {
                data.prompt = `${data.prompt} --mode=custom`;
            }
        } else {
            data.size = params.size || "large";
        }

        // Logging
        this.log('REQUEST', data);

        try {
            const response = await axios.post(
                API_ENDPOINTS.GENERATE,
                data,
                {
                    headers: this.getHeaders(),
                    timeout: 60000 // 60s timeout for initial request
                }
            );

            this.log('RESPONSE', { status: response.status, data: response.data });

            return {
                id: response.data.id,
                status: response.data.status,
                debugContext: {
                    request: data as unknown as Record<string, unknown>,
                    response: response.data
                }
            };
        } catch (error: unknown) {
            let errorResponse = null;
            if (axios.isAxiosError(error) && error.response) {
                errorResponse = error.response.data;
            } else if ((error as any).response?.data) {
                errorResponse = (error as any).response.data;
            }

            this.log('ERROR', { message: (error as Error).message, response: errorResponse });

            if (axios.isAxiosError(error) && error.response) {
                const responseData = error.response.data as { error?: string } | undefined;
                const saturatedHint = responseData?.error === 'relay.group_upstream_saturated'
                    ? " (upstream saturated, please retry later)"
                    : "";
                throw this.createDebugError(
                    `Yunwu Generate API failed: ${error.response.status} ${JSON.stringify(error.response.data)}${saturatedHint}`,
                    'yunwu',
                    data,
                    error.response.data
                );
            }
            throw error;
        }
    }

    async generateVideoMultipart(
        params: YunwuGenerateParams,
        imageBuffers: { referenceImage?: Buffer }
    ): Promise<YunwuGenerateResponse> {
        // 1. Resolve Model Configuration
        const requestedModel = params.model;
        const modelConfig = this.resolveModelConfig(requestedModel, 'sora-2-all');

        // 2. Prepare FormData
        const formData = new FormData();
        formData.append('model', modelConfig.upstreamId);
        formData.append('prompt', params.prompt);
        formData.append('seconds', String(params.duration || modelConfig.defaultDuration));

        const aspectRatio = params.aspectRatio || '16:9';
        const size = params.size || getSizeForAspectRatio(aspectRatio);

        formData.append('aspect_ratio', aspectRatio);
        formData.append('size', size);
        formData.append('watermark', String(params.watermark ?? false));
        formData.append('private', String(params.private ?? false));
        formData.append('style', params.style || DEFAULT_STYLE);

        if (imageBuffers.referenceImage) {
            const blob = new Blob([imageBuffers.referenceImage as unknown as BlobPart], { type: 'image/jpeg' });
            formData.append('input_reference', blob as unknown as Blob, 'reference_image.jpg');
        }

        const debugRequest = {
            model: modelConfig.upstreamId,
            prompt: params.prompt,
            seconds: String(params.duration || modelConfig.defaultDuration),
            aspect_ratio: aspectRatio,
            size: size,
            watermark: String(params.watermark ?? false),
            private: String(params.private ?? false),
            style: params.style || DEFAULT_STYLE,
            has_input_reference: !!imageBuffers.referenceImage
        };

        try {
            const response = await fetch("https://yunwu.ai/v1/videos", {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.apiKey || process.env.YUNWU_API_KEY}`,
                },
                body: formData as unknown as BodyInit
            });

            if (!response.ok) {
                const errText = await response.text();
                let errJson = null;
                try { errJson = JSON.parse(errText); } catch { }

                throw this.createDebugError(
                    `Yunwu Multipart API failed: ${response.status} ${response.statusText} - ${errText}`,
                    'yunwu',
                    debugRequest,
                    errJson || { raw: errText, status: response.status }
                );
            }

            const data = await response.json();
            this.log('RESPONSE_MULTIPART', { endpoint: "https://yunwu.ai/v1/videos", data });

            return {
                id: data.id || data.task_id,
                status: data.status || 'queued',
                debugContext: {
                    request: {
                        ...debugRequest,
                        has_reference_image: !!imageBuffers.referenceImage
                    },
                    response: data
                }
            };

        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            this.log('ERROR_MULTIPART', { error: errorMessage });
            throw error;
        }
    }

    async checkStatus(taskId: string): Promise<YunwuStatusResponse> {
        try {
            const response = await axios.get(
                `${API_ENDPOINTS.CHECK_STATUS}?id=${taskId}`,
                {
                    headers: this.getHeaders(),
                    timeout: 30000 // 30s timeout for status check
                }
            );

            const data = response.data;
            const detail = data.detail || {};
            const rawStatus = detail.status || data.status;

            let status: YunwuStatusResponse['status'] = 'pending';
            let progress = 0;
            let videoUrl = undefined;
            let errorMessage = undefined;

            if (['success', 'succeeded', 'completed'].includes(rawStatus)) {
                status = 'success';
                progress = 100;

                try {
                    const logPath = path.join(process.cwd(), 'yunwu_success_log.json');
                    fs.appendFileSync(logPath, JSON.stringify({ taskId, timestamp: new Date(), data }, null, 2) + '\n---\n');
                } catch { }

                const gens = detail.generations || data.generations || [];
                videoUrl = (gens.length > 0 ? (gens[0].url || gens[0].video_url) : undefined)
                    || detail.video_url || detail.url || data.video_url || data.url;

            } else if (['failed', 'failure'].includes(rawStatus)) {
                status = 'failed';
                // Try to extract error message from various possible locations
                errorMessage = detail.failure_reason
                    || data.error?.message // Standard Yunwu error format
                    || data.error // Sometimes just a string
                    || detail.error
                    || "Unknown failure";

                console.error(`[YunwuClient] checkStatus failed:`, JSON.stringify(data, null, 2));
            } else if (['processing', 'running'].includes(rawStatus)) {
                status = 'processing';
                if (detail.pending_info && typeof detail.pending_info.progress_pct === 'number') {
                    progress = Math.floor(detail.pending_info.progress_pct * 100);
                }
            }

            return {
                task_id: taskId,
                status,
                progress,
                video_url: videoUrl,
                error_message: errorMessage,
            };
        } catch (error) {
            if (axios.isAxiosError(error) && error.response) {
                if (error.response.status === 502) {
                    console.warn(`[YunwuClient] 502 Bad Gateway for ${taskId}.`);
                    return { task_id: taskId, status: 'processing' };
                }
                throw new Error(`Yunwu Status API failed: ${error.response.status} ${JSON.stringify(error.response.data)}`);
            }
            throw error;
        }
    }

    async downloadVideoContent(taskId: string): Promise<Buffer> {
        try {
            const response = await axios.get(
                `${API_ENDPOINTS.DOWNLOAD_CONTENT}/${taskId}/content`,
                {
                    headers: this.getHeaders(),
                    responseType: 'arraybuffer',
                    timeout: 300000, // 5 minutes for download
                }
            );
            return Buffer.from(response.data);
        } catch (error) {
            if (axios.isAxiosError(error) && error.response) {
                throw new Error(`Yunwu Download Content API failed: ${error.response.status} ${JSON.stringify(error.response.data)}`);
            }
            throw error;
        }
    }
}
