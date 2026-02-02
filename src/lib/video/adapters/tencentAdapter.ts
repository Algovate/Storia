/**
 * Tencent Video Adapter
 * 
 * Adapts TencentProvider for the VideoAdapter interface.
 * Used for polling and standardized video generation.
 */

import { VideoAdapter, GenerationResult, TaskStatus, AdapterCapabilities, registerAdapter } from './index';
import { VideoShotSpec } from '@/types/shotSpec';
import { getProvider } from '@/lib/ai/providers';
import { TencentProvider } from '@/lib/ai/providers/tencent';
import { getVideoModelCapabilities } from '@/lib/modelCapabilities';

export class TencentAdapter implements VideoAdapter {
    name = 'tencent';

    async generate(spec: VideoShotSpec): Promise<GenerationResult> {
        try {
            const provider = getProvider('tencent');
            if (!provider || !provider.generateVideo) {
                return { success: false, error: 'Tencent provider not available' };
            }

            // Convert ShotSpec to VideoGenerationInput
            const result = await provider.generateVideo({
                prompt: spec.inputs.positivePrompt,
                duration: spec.parameters.duration,
                aspectRatio: spec.inputs.aspectRatio,
                // Add other mappings as needed
                modelOverride: spec.parameters.model || 'tencent-sora-2.0',
            });

            return {
                success: true,
                taskId: result.taskId,
                assetUrl: result.videoData,
                metadata: {
                    mimeType: result.mimeType
                }
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : String(error)
            };
        }
    }

    async checkStatus(taskId: string): Promise<TaskStatus> {
        const provider = getProvider('tencent') as TencentProvider;
        if (!provider || !provider.getTaskStatus) {
            return { status: 'failed', error: 'Tencent provider does not support status checking' };
        }
        return provider.getTaskStatus(taskId);
    }

    getCapabilities(modelName?: string): AdapterCapabilities {
        const resolvedModel = modelName || 'tencent-sora-2.0';
        const modelCaps = getVideoModelCapabilities(resolvedModel);

        return {
            supportsKeyframeConstraint: modelCaps.supportsStartFrame,
            supportsEndFrame: modelCaps.supportsEndFrame,
            maxDuration: modelCaps.maxDuration,
            minDuration: modelCaps.minDuration,
            supportedDurations: modelCaps.supportedDurations,
            asyncGeneration: modelCaps.asyncGeneration,
            resolutions: modelCaps.resolutions,
            supportsAudio: modelCaps.supportsAudio,
            supportedAspectRatios: modelCaps.supportedAspectRatios,
        };
    }
}

// Register adapters for Tencent models
registerAdapter('tencent-sora-2.0', () => new TencentAdapter());
registerAdapter('tencent-hunyuan', () => new TencentAdapter());
registerAdapter('tencent-hunyuan-1.5', () => new TencentAdapter());
registerAdapter('tencent-kling-2.5', () => new TencentAdapter());
registerAdapter('tencent-hailuo-2.3-fast', () => new TencentAdapter());
registerAdapter('tencent-gv-3.1-fast', () => new TencentAdapter());
registerAdapter('tencent-jimeng-3.0-pro', () => new TencentAdapter());
registerAdapter('tencent-vidu-q2-pro', () => new TencentAdapter());
