import fs from 'fs';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { getProvidersConfig } from '@/lib/config/server';



export interface SunoGenerationResult {
    id: string;
    status: 'submitted' | 'processing' | 'complete' | 'error';
    audio_url?: string;
    image_url?: string;
    title?: string;
    duration?: number;
    error?: string;
}

export interface SunoGenerateOptions {
    model?: string;
    customMode?: boolean;
    callBackUrl?: string;
}

// Internal types for API response
interface SunoApiResponse {
    code: number;
    msg: string;
    data: {
        taskId: string;
        status?: string;
        failReason?: string;
        response?: {
            sunoData?: Array<{
                audioUrl: string;
                imageUrl: string;
                title: string;
                duration: number;
                [key: string]: unknown;
            }>;
            [key: string]: unknown;
        };
        [key: string]: unknown;
    } | null;
}

export class SunoAdapter {
    private apiKey: string;
    private baseUrl: string;
    private config = getProvidersConfig().suno;

    constructor(apiKey: string) {
        this.apiKey = apiKey;
        this.baseUrl = this.config.api_url;
    }

    /**
     * Generate music (BGM or SFX)
     */
    async generate(prompt: string, isInstrumental: boolean = true, options: SunoGenerateOptions = {}): Promise<SunoGenerationResult[]> {
        try {
            console.log(`[SunoAdapter] Requesting generation from: ${this.baseUrl}/generate`);

            const response = await fetch(`${this.baseUrl}/generate`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.apiKey}`
                },
                body: JSON.stringify({
                    prompt,
                    instrumental: isInstrumental,
                    wait_audio: false,
                    callBackUrl: options.callBackUrl || this.config.callback_url,
                    customMode: options.customMode ?? false,
                    model: options.model || this.config.default_model
                })
            });

            if (!response.ok) {
                let errorBody = "";
                try { errorBody = await response.text(); } catch { }
                throw new Error(`Suno API Error: ${response.status} ${response.statusText} - ${errorBody}`);
            }

            const data = await response.json() as SunoApiResponse;

            // Wrapper specific response handling
            if (data.code === 200 && data.data && data.data.taskId) {
                return [{
                    id: data.data.taskId,
                    status: 'submitted'
                }];
            }

            // Fallback
            return [] as SunoGenerationResult[];
        } catch (error) {
            console.error("Suno generation failed:", error);
            throw error;
        }
    }

    /**
     * Get generation status using record-info endpoint
     */
    async getStatus(ids: string[]): Promise<SunoGenerationResult[]> {
        const requestWithRetry = async (url: string, attempt: number, maxAttempts: number): Promise<Response> => {
            const controller = new AbortController();
            const timeoutMs = 30000; // Increased to 30s
            const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

            try {
                const response = await fetch(url, {
                    headers: {
                        'Authorization': `Bearer ${this.apiKey}`
                    },
                    signal: controller.signal,
                });

                if (response.status === 524 && attempt < maxAttempts) {
                    const backoffMs = 1000 * Math.pow(2, attempt - 1);
                    console.warn(`[SunoAdapter] HTTP 524 from ${url}, retrying in ${backoffMs}ms (attempt ${attempt}/${maxAttempts})`);
                    await new Promise(resolve => setTimeout(resolve, backoffMs));
                    return requestWithRetry(url, attempt + 1, maxAttempts);
                }

                return response;
            } catch (error) {
                if (error instanceof Error && error.name === 'AbortError' && attempt < maxAttempts) {
                    const backoffMs = 1000 * Math.pow(2, attempt - 1);
                    console.warn(`[SunoAdapter] Client timeout (30s) for ${url}, retrying in ${backoffMs}ms (attempt ${attempt}/${maxAttempts})`);
                    await new Promise(resolve => setTimeout(resolve, backoffMs));
                    return requestWithRetry(url, attempt + 1, maxAttempts);
                }
                throw error;
            } finally {
                clearTimeout(timeoutId);
            }
        };

        const results = await Promise.all(ids.map(async (taskId) => {
            try {
                const url = `${this.baseUrl}/generate/record-info?taskId=${taskId}`;
                const response = await requestWithRetry(url, 1, 3);

                if (!response.ok) {
                    console.warn(`Failed to get status for ${taskId} (${url}): ${response.status}`);
                    return { id: taskId, status: 'error' as const, error: `HTTP ${response.status}` };
                }

                const data = await response.json() as SunoApiResponse;

                if (data.code === 200 && data.data) {
                    const info = data.data;

                    const statusMap: Record<string, SunoGenerationResult['status']> = {
                        'PENDING': 'processing',
                        'TEXT_SUCCESS': 'processing',
                        'FIRST_SUCCESS': 'processing',
                        'SUCCESS': 'complete',
                        'CREATE_TASK_FAILED': 'error',
                        'GENERATE_AUDIO_FAILED': 'error',
                        'CALLBACK_EXCEPTION': 'error',
                        'SENSITIVE_WORD_ERROR': 'error'
                    };

                    const mappedStatus = statusMap[info.status || ''] || 'processing';

                    const result: SunoGenerationResult = {
                        id: taskId,
                        status: mappedStatus,
                        error: info.failReason
                    };

                    // Try to find audio url in response.sunoData
                    if (info.response?.sunoData && Array.isArray(info.response.sunoData)) {
                        const clip = info.response.sunoData.find((c) => c.audioUrl);
                        if (clip) {
                            result.audio_url = clip.audioUrl;
                            result.image_url = clip.imageUrl;
                            result.title = clip.title;
                            result.duration = clip.duration;
                        }
                    }

                    return result;
                }

                return { id: taskId, status: 'processing' as const }; // Fallback

            } catch (e) {
                console.error(`Error checking status for ${taskId}`, e);
                return { id: taskId, status: 'error' as const, error: String(e) };
            }
        }));

        return results;
    }

    async downloadAudio(url: string, outputPath: string): Promise<void> {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Failed to download audio: ${response.status}`);

        const fileStream = fs.createWriteStream(outputPath);
        fileStream.setMaxListeners(0);
        if (!response.body) throw new Error("Failed to download audio: empty response body");
        const nodeStream = Readable.from(response.body as unknown as AsyncIterable<Uint8Array>);
        await pipeline(nodeStream, fileStream);
    }
}
