/**
 * GPTProto Sora 2 Adapters
 *
 * Supports multiple API formats for GPTProto's Sora 2 video generation:
 * - Official: Standard OpenAI-compatible format (4-12s)
 * - V3: GPTProto JSON format (4-12s, simpler)
 * - Reverse: Extended format with longer durations (10-25s) and character consistency
 *
 * Important: Sora 2 models do NOT support start frames (supports_start_frame: false).
 * The input_reference/images fields are used as reference images for style/character consistency,
 * NOT to control the first frame of the generated video.
 *
 * API References:
 * - https://docs.gptproto.com/docs/allapi/OpenAI/sora-2/official-format/
 * - https://docs.gptproto.com/docs/allapi/OpenAI/sora-2/gptproto-format/
 * - https://docs.gptproto.com/docs/allapi/OpenAI/sora-2/reverse-format/
 */

import { VideoAdapter, GenerationResult, TaskStatus, AdapterCapabilities, registerAdapter } from '../index';
import { VideoShotSpec } from '@/types/shotSpec';
import { getVideoModelCapabilities } from '@/lib/modelCapabilities';
import { GptprotoAdapterConfig } from './types';
import { DURATION_CONFIG } from './config';
import { snapToNearest, toPublicUrl } from './utils';
import { generateOfficial, checkStatusOfficial } from './official';
import { generateV3, checkStatusV3 } from './v3';
import { generateReverse } from './reverse';
import { createSmartGptprotoAdapter } from './smart';

// Re-export types for external use
export * from './types';
export { createSmartGptprotoAdapter } from './smart';

// =============================================================================
// Adapter Factory
// =============================================================================

/**
 * Create a GPTProto adapter with explicit format configuration
 */
function createGptprotoAdapter(config: GptprotoAdapterConfig): VideoAdapter {
    const apiKey = process.env.GPTPROTO_API_KEY;

    return {
        name: config.adapterName,

        async generate(spec: VideoShotSpec): Promise<GenerationResult> {
            if (!apiKey) {
                return {
                    success: false,
                    error: 'GPTProto API key not configured. Set GPTPROTO_API_KEY environment variable.',
                };
            }

            try {
                const { inputs, parameters } = spec;
                const prompt = inputs.positivePrompt;

                // Snap duration to supported values for this format
                const supportedDurations = DURATION_CONFIG[config.apiFormat][config.modelVariant];
                const duration = snapToNearest(parameters.duration || 5, supportedDurations);

                // Convert local path to public URL for V3/Reverse formats
                const publicImageUrl = toPublicUrl(inputs.startImage);

                console.log(`[${config.logPrefix}] Generating video:`, {
                    format: config.apiFormat,
                    model: config.modelVariant,
                    duration,
                    promptLength: prompt.length,
                    hasImage: !!inputs.startImage,
                    publicImageUrl: publicImageUrl?.substring(0, 80),
                });

                let result: GenerationResult;

                switch (config.apiFormat) {
                    case 'official':
                        // Official format can use local path (FormData upload)
                        result = await generateOfficial(config, apiKey, prompt, duration, inputs.startImage, parameters.aspectRatio);
                        break;
                    case 'v3':
                        // V3 requires public URL
                        result = await generateV3(config, apiKey, prompt, duration, publicImageUrl);
                        break;
                    case 'reverse':
                        // Reverse requires public URL
                        result = await generateReverse(config, apiKey, prompt, duration, publicImageUrl, spec);
                        break;
                    default:
                        return { success: false, error: `Unknown API format: ${config.apiFormat}` };
                }

                return result;

            } catch (error) {
                console.error(`[${config.logPrefix}] Error:`, error);
                return {
                    success: false,
                    error: error instanceof Error ? error.message : 'Unknown error',
                };
            }
        },

        async checkStatus(taskId: string): Promise<TaskStatus> {
            if (!apiKey) {
                return { status: 'failed', error: 'API key not configured' };
            }

            try {
                if (config.apiFormat === 'official') {
                    return await checkStatusOfficial(config, apiKey, taskId);
                } else {
                    return await checkStatusV3(config, apiKey, taskId);
                }
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : 'Status check failed';
                console.error(`[${config.logPrefix}] Status check error:`, errorMessage);
                return { status: 'failed', error: errorMessage };
            }
        },

        getCapabilities(modelName?: string): AdapterCapabilities {
            const resolvedModel = modelName || config.capabilitiesModel;
            const modelCaps = getVideoModelCapabilities(resolvedModel);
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
        },
    };
}

// =============================================================================
// Register Adapters
// =============================================================================

// Smart adapters - auto-select optimal API format based on scene requirements
registerAdapter('gptproto-sora2', () => createSmartGptprotoAdapter('sora-2'));
registerAdapter('gptproto-sora2-pro', () => createSmartGptprotoAdapter('sora-2-pro'));

// Explicit format adapters (for manual override)
registerAdapter('gptproto-sora2-official', () => createGptprotoAdapter({
    adapterName: 'gptproto-sora2-official',
    apiFormat: 'official',
    modelVariant: 'sora-2',
    capabilitiesModel: 'gptproto-sora-2',
    logPrefix: 'GptprotoSora2Official',
}));

registerAdapter('gptproto-sora2-pro-official', () => createGptprotoAdapter({
    adapterName: 'gptproto-sora2-pro-official',
    apiFormat: 'official',
    modelVariant: 'sora-2-pro',
    capabilitiesModel: 'gptproto-sora-2-pro',
    logPrefix: 'GptprotoSora2ProOfficial',
}));

// V3 JSON format (4-12s, simpler API)
registerAdapter('gptproto-sora2-v3', () => createGptprotoAdapter({
    adapterName: 'gptproto-sora2-v3',
    apiFormat: 'v3',
    modelVariant: 'sora-2',
    capabilitiesModel: 'gptproto-sora-2',
    logPrefix: 'GptprotoSora2V3',
}));

registerAdapter('gptproto-sora2-pro-v3', () => createGptprotoAdapter({
    adapterName: 'gptproto-sora2-pro-v3',
    apiFormat: 'v3',
    modelVariant: 'sora-2-pro',
    capabilitiesModel: 'gptproto-sora-2-pro',
    logPrefix: 'GptprotoSora2ProV3',
}));

// Reverse format (10-15s for sora-2, 10-25s for sora-2-pro)
registerAdapter('gptproto-sora2-reverse', () => createGptprotoAdapter({
    adapterName: 'gptproto-sora2-reverse',
    apiFormat: 'reverse',
    modelVariant: 'sora-2',
    capabilitiesModel: 'gptproto-sora-2-reverse',
    logPrefix: 'GptprotoSora2Reverse',
}));

registerAdapter('gptproto-sora2-pro-reverse', () => createGptprotoAdapter({
    adapterName: 'gptproto-sora2-pro-reverse',
    apiFormat: 'reverse',
    modelVariant: 'sora-2-pro',
    capabilitiesModel: 'gptproto-sora-2-pro-reverse',
    logPrefix: 'GptprotoSora2ProReverse',
}));
