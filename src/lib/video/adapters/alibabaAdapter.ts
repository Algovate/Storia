/**
 * Alibaba (Wan) Video Adapter
 *
 * Integration with Alibaba DashScope Wan 2.6 I2V/T2V video generation.
 * - wan2.6-i2v: image-to-video (requires start frame)
 * - wan2.6-t2v: text-to-video (start frame optional)
 *
 * API: https://help.aliyun.com/zh/dashscope/
 */

import {
    type VideoAdapter,
    type GenerationResult,
    type TaskStatus,
    type AdapterCapabilities,
    registerAdapter,
} from './index';
import type { VideoShotSpec } from '@/types/shotSpec';
import { getVideoModelCapabilities, snapDuration } from '@/lib/modelCapabilities';
import { WanTaskStatus } from '@/lib/ai/providers/alibaba/types';
import type { WanAsyncResponse, WanTaskResult, WanVideoRequest } from '@/lib/ai/providers/alibaba/types';
import { collectReferenceImageUrls } from './utils/referenceInputs';

const API_BASE = 'https://dashscope.aliyuncs.com';
const VIDEO_SYNTHESIS_URL = `${API_BASE}/api/v1/services/aigc/video-generation/video-synthesis`;
const TASKS_URL = `${API_BASE}/api/v1/tasks`;

// -----------------------------------------------------------------------------
// Alibaba Adapter
// -----------------------------------------------------------------------------

export class AlibabaAdapter implements VideoAdapter {
    name = 'alibaba-wan';

    private apiKey: string | undefined = process.env.ALIBABA_API_KEY;

    async generate(spec: VideoShotSpec): Promise<GenerationResult> {
        if (!this.apiKey) {
            return {
                success: false,
                error:
                    'Alibaba API key not configured. Set ALIBABA_API_KEY environment variable.',
            };
        }

        const { inputs, parameters } = spec;
        const model = parameters.model as string;
        const isTextToVideo = model === 'wan2.6-t2v';

        if (!isTextToVideo && !inputs.startImage) {
            return {
                success: false,
                error:
                    'wan2.6-i2v 需要输入首帧图像（起始帧或参考图）。角色视频参考为视频 URL，不可用作图像输入。',
            };
        }

        const referenceImages = collectReferenceImageUrls(inputs, { includeStartImage: true, limit: 5 });
        let imgUrl: string | undefined = inputs.startImage || referenceImages[0] || undefined;
        if (imgUrl && !imgUrl.startsWith('data:') && !imgUrl.startsWith('http://') && !imgUrl.startsWith('https://')) {
            imgUrl = `data:image/png;base64,${imgUrl}`;
        }
        if (imgUrl?.startsWith('data:')) {
            try {
                const { compressImage } = await import('@/lib/image/compression');
                const buf = await compressImage(imgUrl, {
                    maxDimension: 1280,
                    quality: 85,
                    format: 'jpeg',
                });
                imgUrl = `data:image/jpeg;base64,${buf.toString('base64')}`;
            } catch (e) {
                console.warn('[AlibabaAdapter] Failed to compress start-frame image, using original:', e);
            }
        }

        const duration = snapDuration(model, parameters.duration ?? 10);
        const resolution = this.resolveResolution();

        const requestBody: WanVideoRequest = {
            model,
            input: {
                prompt: inputs.positivePrompt ?? '',
                ...(imgUrl ? { img_url: imgUrl } : {}),
            },
            parameters: {
                resolution,
                duration,
                prompt_extend: true,
                watermark: false,
            },
        };

        try {
            const response = await fetch(VIDEO_SYNTHESIS_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${this.apiKey}`,
                    'X-DashScope-Async': 'enable',
                },
                body: JSON.stringify(requestBody),
            });

            const responseText = await response.text();
            let data: unknown;
            try {
                data = JSON.parse(responseText);
            } catch {
                data = responseText;
            }

            if (!response.ok) {
                const parsed = typeof data === 'object' && data !== null ? (data as { code?: string; message?: string }) : null;
                if (
                    parsed?.code === 'InvalidParameter.DataInspection' &&
                    /exceeds.*allowable.*length/i.test(parsed?.message ?? '')
                ) {
                    return {
                        success: false,
                        error:
                            '首帧图像过大，超出内容审核长度限制。请使用更小的图片（建议 < 2MB）或可访问的图片 URL。',
                    };
                }
                return {
                    success: false,
                    error: `Alibaba Video API error: ${response.status} - ${responseText}`,
                };
            }

            const wan = data as WanAsyncResponse;
            const taskId = wan.output?.task_id;
            if (!taskId) {
                return {
                    success: false,
                    error: 'No task ID returned from Alibaba Video API',
                };
            }

            return {
                success: true,
                taskId,
                metadata: {
                    model,
                    task_status: wan.output?.task_status,
                },
            };
        } catch (error) {
            console.error('[AlibabaAdapter] generate error:', error);
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
            };
        }
    }

    async checkStatus(taskId: string): Promise<TaskStatus> {
        if (!this.apiKey) {
            return { status: 'failed', error: 'API key not configured' };
        }

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 30000);

            const response = await fetch(`${TASKS_URL}/${taskId}`, {
                method: 'GET',
                headers: { Authorization: `Bearer ${this.apiKey}` },
                signal: controller.signal,
            }).finally(() => clearTimeout(timeoutId));

            if (!response.ok) {
                const text = await response.text().catch(() => 'Unknown error');
                console.error(`[AlibabaAdapter] Status check failed for task ${taskId}:`, response.status, text);
                return {
                    status: 'failed',
                    error: `Status check failed: ${response.status} - ${text}`,
                };
            }

            const data = (await response.json()) as WanTaskResult;
            const status = data.output?.task_status;

            switch (status) {
                case WanTaskStatus.PENDING:
                    return { status: 'pending' };
                case WanTaskStatus.RUNNING:
                    return { status: 'processing' };
                case WanTaskStatus.SUCCEEDED: {
                    const assetUrl = data.output?.video_url ?? data.output?.results?.[0]?.url;
                    if (!assetUrl) {
                        return {
                            status: 'failed',
                            error: 'Task succeeded but no video URL returned',
                        };
                    }
                    return { status: 'completed', assetUrl };
                }
                case WanTaskStatus.FAILED:
                case WanTaskStatus.UNKNOWN: {
                    const out = data.output as { message?: string; error_message?: string };
                    const errMsg = out?.message ?? out?.error_message ?? 'Generation failed';
                    return { status: 'failed', error: errMsg };
                }
                default:
                    return { status: 'pending' };
            }
        } catch (error) {
            const isTimeout = error instanceof Error && error.name === 'AbortError';
            const msg = isTimeout
                ? 'API请求超时 (30秒)'
                : error instanceof Error ? error.message : 'Status check failed';
            console.error(`[AlibabaAdapter] Error checking status for task ${taskId}:`, msg);
            if (isTimeout) return { status: 'pending' };
            return { status: 'failed', error: msg };
        }
    }

    getCapabilities(modelName?: string): AdapterCapabilities {
        const resolved = modelName || 'wan2.6-i2v';
        const caps = getVideoModelCapabilities(resolved);
        return {
            supportsKeyframeConstraint: caps.supportsStartFrame,
            supportsEndFrame: caps.supportsEndFrame ?? false,
            maxDuration: caps.maxDuration,
            minDuration: caps.minDuration,
            supportedDurations: caps.supportedDurations,
            asyncGeneration: caps.asyncGeneration,
            resolutions: caps.resolutions,
            supportsAudio: caps.supportsAudio,
            supportedAspectRatios: caps.supportedAspectRatios,
        };
    }

    private resolveResolution(): string {
        // Wan supports 480P, 720P, 1080P. Models config uses 720p for wan2.6-i2v/t2v.
        return '720P';
    }
}

// -----------------------------------------------------------------------------
// Register
// -----------------------------------------------------------------------------

registerAdapter('wan2.6-i2v', () => new AlibabaAdapter());
registerAdapter('wan2.6-t2v', () => new AlibabaAdapter());
