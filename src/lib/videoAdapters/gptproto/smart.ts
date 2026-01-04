/**
 * GPTProto Smart Format Selection
 * Auto-selects optimal API format based on scene requirements
 */

import { VideoAdapter, GenerationResult, TaskStatus, AdapterCapabilities } from '../index';
import { VideoShotSpec } from '@/types/shotSpec';
import { getVideoModelCapabilities } from '@/lib/modelCapabilities';
import {
    GptprotoAdapterConfig,
    ModelVariant,
    SmartSelectionContext,
    SmartFormatResult,
    ApiFormat
} from './types';
import { DURATION_CONFIG } from './config';
import { snapToNearest } from './utils';
import { generateOfficial, checkStatusOfficial } from './official';
import { generateV3, checkStatusV3 } from './v3';
import { generateReverse } from './reverse';

/**
 * Select optimal API format based on scene requirements
 */
export function selectOptimalFormat(
    modelVariant: ModelVariant,
    context: SmartSelectionContext
): SmartFormatResult {
    const { duration, imageUrl, hasCharacterReference } = context;

    // Get max duration for each format
    const officialMaxDuration = Math.max(...DURATION_CONFIG.official[modelVariant]);
    const reverseMinDuration = Math.min(...DURATION_CONFIG.reverse[modelVariant]);

    // Rule 1: Long duration or character consistency → Reverse format
    if (duration > officialMaxDuration || hasCharacterReference) {
        return {
            format: 'reverse',
            reason: duration > officialMaxDuration
                ? `Duration ${duration}s exceeds official max ${officialMaxDuration}s`
                : 'Character consistency required'
        };
    }

    // Rule 2: Public URL → V3 format (simpler JSON API)
    if (imageUrl && (imageUrl.startsWith('http://') || imageUrl.startsWith('https://'))) {
        return {
            format: 'v3',
            reason: 'Public image URL detected, using V3 JSON API'
        };
    }

    // Rule 3: Local path or no image → Official format (supports FormData upload)
    return {
        format: 'official',
        reason: imageUrl ? 'Local image path, using Official FormData API' : 'No image, using Official API'
    };
}

/**
 * Create a smart adapter that auto-selects the optimal API format
 */
export function createSmartGptprotoAdapter(modelVariant: ModelVariant): VideoAdapter {
    const apiKey = process.env.GPTPROTO_API_KEY;
    const adapterName = modelVariant === 'sora-2' ? 'gptproto-sora2' : 'gptproto-sora2-pro';
    const logPrefix = modelVariant === 'sora-2' ? 'SmartSora2' : 'SmartSora2Pro';

    return {
        name: adapterName,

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
                const requestedDuration = parameters.duration || 5;

                // Smart format selection
                const selection = selectOptimalFormat(modelVariant, {
                    duration: requestedDuration,
                    imageUrl: inputs.startImage,
                    hasCharacterReference: !!(spec as unknown as Record<string, unknown>).characterReferenceUrl,
                });

                console.log(`[${logPrefix}] Smart selection:`, {
                    selectedFormat: selection.format,
                    reason: selection.reason,
                    requestedDuration,
                    hasImage: !!inputs.startImage,
                });

                // Snap duration to supported values for selected format
                const supportedDurations = DURATION_CONFIG[selection.format][modelVariant];
                const duration = snapToNearest(requestedDuration, supportedDurations);

                // Create config for the selected format
                const config: GptprotoAdapterConfig = {
                    adapterName,
                    apiFormat: selection.format,
                    modelVariant,
                    capabilitiesModel: selection.format === 'reverse'
                        ? `gptproto-sora-2${modelVariant === 'sora-2-pro' ? '-pro' : ''}-reverse`
                        : `gptproto-sora-2${modelVariant === 'sora-2-pro' ? '-pro' : ''}`,
                    logPrefix,
                };

                console.log(`[${logPrefix}] Generating video:`, {
                    format: selection.format,
                    model: modelVariant,
                    duration,
                    promptLength: prompt.length,
                    hasImage: !!inputs.startImage,
                });

                let result: GenerationResult;

                switch (selection.format) {
                    case 'official':
                        result = await generateOfficial(config, apiKey, prompt, duration, inputs.startImage, parameters.aspectRatio);
                        break;
                    case 'v3':
                        result = await generateV3(config, apiKey, prompt, duration, inputs.startImage);
                        break;
                    case 'reverse':
                        result = await generateReverse(config, apiKey, prompt, duration, inputs.startImage, spec);
                        break;
                    default:
                        return { success: false, error: `Unknown API format: ${selection.format}` };
                }

                // Add format info to metadata
                if (result.success && result.metadata) {
                    result.metadata.smartSelection = selection;
                }

                return result;

            } catch (error) {
                console.error(`[${logPrefix}] Error:`, error);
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
                // Detect format by task ID pattern
                const isUuidFormat = /video_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(taskId);

                const config: GptprotoAdapterConfig = {
                    adapterName,
                    apiFormat: isUuidFormat ? 'reverse' : 'official',
                    modelVariant,
                    capabilitiesModel: `gptproto-sora-2${modelVariant === 'sora-2-pro' ? '-pro' : ''}`,
                    logPrefix,
                };

                if (isUuidFormat) {
                    console.log(`[${logPrefix}] Using V3/Reverse status endpoint for UUID format task`);
                    return await checkStatusV3(config, apiKey, taskId);
                } else {
                    console.log(`[${logPrefix}] Using Official status endpoint`);
                    return await checkStatusOfficial(config, apiKey, taskId);
                }

            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : 'Status check failed';
                console.error(`[${logPrefix}] Status check error:`, errorMessage);
                return { status: 'failed', error: errorMessage };
            }
        },

        getCapabilities(): AdapterCapabilities {
            // Return combined capabilities (union of all formats)
            const officialCaps = getVideoModelCapabilities(`gptproto-sora-2${modelVariant === 'sora-2-pro' ? '-pro' : ''}`);
            const reverseCaps = getVideoModelCapabilities(`gptproto-sora-2${modelVariant === 'sora-2-pro' ? '-pro' : ''}-reverse`);

            return {
                supportsKeyframeConstraint: officialCaps.supportsStartFrame,
                supportsEndFrame: reverseCaps.supportsEndFrame || officialCaps.supportsEndFrame,
                maxDuration: Math.max(officialCaps.maxDuration, reverseCaps.maxDuration),
                minDuration: Math.min(officialCaps.minDuration, reverseCaps.minDuration),
                supportedDurations: [...new Set([
                    ...(officialCaps.supportedDurations || []),
                    ...(reverseCaps.supportedDurations || [])
                ])].sort((a, b) => a - b),
                asyncGeneration: officialCaps.asyncGeneration,
                resolutions: officialCaps.resolutions,
                supportedAspectRatios: officialCaps.supportedAspectRatios,
            };
        },
    };
}
