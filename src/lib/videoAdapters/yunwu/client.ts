
import axios from 'axios';

const API_ENDPOINTS = {
    GENERATE: "https://yunwu.ai/v1/video/create",
    CHECK_STATUS: "https://yunwu.ai/v1/video/query",
};

export interface YunwuGenerateParams {
    prompt: string;
    images?: string[];
    duration?: number;
    orientation?: 'landscape' | 'portrait' | 'square';
    size?: 'large'; // Seems strictly 'large' in examples, or maybe '1080p' maps to it?
    model?: string;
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
        try {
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
                // Determine resolution based on aspect ratio (defaulting to 1080p class)
                if (data.aspect_ratio === '9:16') data.size = "1080x1920";
                else if (data.aspect_ratio === '1:1') data.size = "1024x1024";
                else data.size = "1920x1080";
            } else {
                // Default 'large-preset'
                data.size = params.size || "large";
            }

            const response = await axios.post(
                API_ENDPOINTS.GENERATE,
                data,
                { headers: this.getHeaders() }
            );

            // Response example: { "id": "...", "status": "pending" }
            return {
                id: response.data.id,
                status: response.data.status
            };
        } catch (error) {
            if (axios.isAxiosError(error) && error.response) {
                throw new Error(`Yunwu Generate API failed: ${error.response.status} ${JSON.stringify(error.response.data)}`);
            }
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
                // Try to find video URL in generations
                if (detail.generations && detail.generations.length > 0) {
                    videoUrl = detail.generations[0].url || detail.generations[0].video_url; // Adjust based on actual success response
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
}
