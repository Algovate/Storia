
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
}

export interface YunwuGenerateResponse {
    id: string; // "sora-2:task_..."
    status: string;
}

export interface YunwuStatusResponse {
    task_id: string;
    status: 'pending' | 'processing' | 'success' | 'failed';
    progress?: number;
    video_url?: string;
    error_message?: string;
}

// Configuration Strategy Pattern
type SizeStrategy = 'large-preset' | 'explicit-resolution';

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

    async generateVideo(params: YunwuGenerateParams): Promise<YunwuGenerateResponse> {

        // 1. Resolve Model Configuration
        const requestedModel = params.model || 'sora-2';
        // Allow passing upstream ID directly or mapping to it. 
        // In a robust system, we might normalize this further.
        const modelConfig = YUNWU_MODELS[requestedModel] || YUNWU_MODELS['sora-2'];

        // 2. Build Base Request
        interface YunwuGenerateRequest {
            model: string;
            prompt: string;
            image_url?: string;
            duration: number;
            aspect_ratio: string;
            size?: string;
            watermark: boolean;
            private: boolean;
        }

        const data: YunwuGenerateRequest = {
            model: modelConfig.upstreamId,
            prompt: params.prompt,
            image_url: params.images && params.images.length > 0 ? params.images[0] : undefined,
            duration: params.duration || modelConfig.defaultDuration,
            aspect_ratio: params.orientation === 'portrait' ? '9:16' :
                params.orientation === 'square' ? '1:1' : '16:9',
            watermark: false,
            private: true
        };

        // 3. Apply Size Strategy
        if (modelConfig.sizeStrategy === 'explicit-resolution') {
            // Determine resolution based on aspect ratio (using config)
            data.size = getSizeForAspectRatio(data.aspect_ratio);
            // Override for 1:1 aspect ratio (special case)
            if (data.aspect_ratio === '1:1') data.size = "1024x1024";
        } else {
            // Default 'large-preset'
            data.size = params.size || "large";
        }

        // LOGGING: Write request and response to debug log
        try {
            const logPath = path.join(process.cwd(), 'yunwu_debug_log.json');

            // Create a shallow copy for logging to avoid modifying the actual data
            const logData = { ...data };
            if (logData.image_url && logData.image_url.length > 200) {
                logData.image_url = logData.image_url.substring(0, 50) + `...[length: ${logData.image_url.length}]...` + logData.image_url.substring(logData.image_url.length - 20);
            }

            fs.appendFileSync(logPath, JSON.stringify({
                timestamp: new Date().toISOString(),
                type: 'REQUEST',
                endpoint: API_ENDPOINTS.GENERATE,
                params: logData
            }, null, 2) + '\n,\n');

            const response = await axios.post(
                API_ENDPOINTS.GENERATE,
                data,
                { headers: this.getHeaders() }
            );

            fs.appendFileSync(logPath, JSON.stringify({
                timestamp: new Date().toISOString(),
                type: 'RESPONSE',
                endpoint: API_ENDPOINTS.GENERATE,
                status: response.status,
                data: response.data
            }, null, 2) + '\n,\n');

            // Response example: { "id": "...", "status": "pending" }
            return {
                id: response.data.id,
                status: response.data.status
            };
        } catch (error: unknown) {
            try {
                const logPath = path.join(process.cwd(), 'yunwu_debug_log.json');
                const err = error as { message?: string; response?: { data: unknown } };
                fs.appendFileSync(logPath, JSON.stringify({
                    timestamp: new Date().toISOString(),
                    type: 'ERROR',
                    endpoint: API_ENDPOINTS.GENERATE,
                    error: err.message || String(error),
                    response: err.response ? err.response.data : null
                }, null, 2) + '\n,\n');
            } catch { }

            if (axios.isAxiosError(error) && error.response) {
                throw new Error(`Yunwu Generate API failed: ${error.response.status} ${JSON.stringify(error.response.data)}`);
            }
            throw error;
        }
    }

    async generateVideoMultipart(
        params: YunwuGenerateParams,
        imageBuffers: { referenceImage?: Buffer; startImage?: Buffer }
    ): Promise<YunwuGenerateResponse> {
        try {
            // 1. Resolve Model Configuration
            const requestedModel = params.model || 'sora-2-all';
            const modelConfig = YUNWU_MODELS[requestedModel] || YUNWU_MODELS['sora-2-all'];

            // 2. Prepare FormData
            const formData = new FormData();
            formData.append('model', modelConfig.upstreamId);
            formData.append('prompt', params.prompt);
            formData.append('seconds', String(params.duration || modelConfig.defaultDuration));

            // Force aspect_ratio and size if not provided, but respect params if they are.
            const aspectRatio = params.aspectRatio || '16:9';
            // Get resolution from config (with aspect ratio fallback)
            const size = params.size || getSizeForAspectRatio(aspectRatio);

            formData.append('aspect_ratio', aspectRatio);
            formData.append('size', size);

            // Add watermark, private, style parameters (with defaults)
            formData.append('watermark', String(params.watermark ?? false));
            formData.append('private', String(params.private ?? false));
            formData.append('style', params.style || DEFAULT_STYLE);

            if (imageBuffers.referenceImage) {
                const blob = new Blob([imageBuffers.referenceImage as unknown as BlobPart], { type: 'image/jpeg' });
                formData.append('input_reference', blob as unknown as Blob, 'reference_image.jpg');
            }

            if (imageBuffers.startImage) {
                const blob = new Blob([imageBuffers.startImage as unknown as BlobPart], { type: 'image/jpeg' });
                // Note: Documentation usually refers to start image as 'input_source' or similar in multipart
                // Assuming 'input_source' for now. If failure, might be 'input_image' or 'images'
                formData.append('input_source', blob as unknown as Blob, 'start_image.jpg');
            }

            // 3. Send Request via Fetch (axios multipart is complex in Node)
            const response = await fetch("https://yunwu.ai/v1/videos", {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.apiKey || process.env.YUNWU_API_KEY}`,
                },
                // Use safe cast for body compat
                body: formData as unknown as BodyInit
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`Yunwu Multipart API failed: ${response.status} ${response.statusText} - ${errText}`);
            }

            const data = await response.json();

            // LOGGING
            try {
                const logPath = path.join(process.cwd(), 'yunwu_debug_log.json');
                fs.appendFileSync(logPath, JSON.stringify({
                    timestamp: new Date().toISOString(),
                    type: 'RESPONSE_MULTIPART',
                    endpoint: "https://yunwu.ai/v1/videos",
                    data: data
                }, null, 2) + '\n,\n');
            } catch { }

            return {
                id: data.id || data.task_id,
                status: data.status || 'queued'
            };

        } catch (error: unknown) {
            // LOGGING
            try {
                const logPath = path.join(process.cwd(), 'yunwu_debug_log.json');
                const errorMessage = error instanceof Error ? error.message : String(error);
                fs.appendFileSync(logPath, JSON.stringify({
                    timestamp: new Date().toISOString(),
                    type: 'ERROR_MULTIPART',
                    error: errorMessage
                }, null, 2) + '\n,\n');
            } catch { }
            throw error;
        }
    }

    async checkStatus(taskId: string): Promise<YunwuStatusResponse> {
        try {
            const response = await axios.get(
                `${API_ENDPOINTS.CHECK_STATUS}?id=${taskId}`,
                { headers: this.getHeaders() }
            );

            const data = response.data;
            const detail = data.detail || {};
            const rawStatus = detail.status || data.status;

            let status: YunwuStatusResponse['status'] = 'pending';
            let progress = 0;
            let videoUrl = undefined;
            let errorMessage = undefined;

            if (rawStatus === 'success' || rawStatus === 'succeeded' || rawStatus === 'completed') {
                status = 'success';
                progress = 100;
                console.log(`[YunwuClient] checkStatus success response for ${taskId}:`, JSON.stringify(data, null, 2));

                // LOGGING: Write to file to debug video URL extraction
                try {
                    const logPath = path.join(process.cwd(), 'yunwu_success_log.json');
                    fs.appendFileSync(logPath, JSON.stringify({ taskId, timestamp: new Date(), data }, null, 2) + '\n---\n');
                } catch (e) { console.error("Failed to write log", e); }

                // Try to find video URL in generations
                const gens = detail.generations || data.generations || [];
                if (gens && gens.length > 0) {
                    videoUrl = gens[0].url || gens[0].video_url; // Adjust based on actual success response
                }

                // Fallback to direct URL fields
                if (!videoUrl) {
                    videoUrl = detail.video_url || detail.url || data.video_url || data.url;
                }
            } else if (rawStatus === 'failed' || rawStatus === 'failure') {
                status = 'failed';
                errorMessage = detail.failure_reason || "Unknown failure";
            } else if (rawStatus === 'processing' || rawStatus === 'running') {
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
                // Handle 502 Bad Gateway (transient server issue)
                if (error.response.status === 502) {
                    console.warn(`[YunwuClient] checkStatus 502 Bad Gateway for task ${taskId}. Treating as transient/processing.`);
                    return {
                        task_id: taskId,
                        status: 'processing',
                    };
                }
                throw new Error(`Yunwu Status API failed: ${error.response.status} ${JSON.stringify(error.response.data)}`);
            }
            throw error;
        }
    }

    /**
     * Download video content using the /v1/videos/{id}/content endpoint
     * This is the primary method for downloading Yunwu videos (direct OSS download is skipped)
     */
    async downloadVideoContent(taskId: string): Promise<Buffer> {
        try {
            const response = await axios.get(
                `${API_ENDPOINTS.DOWNLOAD_CONTENT}/${taskId}/content`,
                {
                    headers: this.getHeaders(),
                    responseType: 'arraybuffer',
                    timeout: 300000, // 5 minutes for large video files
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
