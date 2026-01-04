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
import { snapToNearest, toPublicUrl, isPublicUrl } from './utils';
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

    // Check if image is a public URL (required for V3/Reverse formats)
    const isPublicUrl = imageUrl && (imageUrl.startsWith('http://') || imageUrl.startsWith('https://'));
    const isLocalPath = imageUrl && !isPublicUrl;

    // Check duration constraints
    const useReverseForDuration = duration > officialMaxDuration;

    // Rule 1: Long duration (typically >12s) or character consistency → Reverse format (ONLY if public URL available)
    if ((useReverseForDuration || hasCharacterReference) && isPublicUrl) {
        return {
            format: 'reverse',
            reason: useReverseForDuration
                ? `Duration ${duration}s exceeds official max ${officialMaxDuration}s, using Reverse with public URL`
                : 'Character consistency required'
        };
    }

    // Rule 2: Long duration (over 25s) but only local path available → Official format with warning
    // This is a limitation: Reverse API doesn't support local file upload
    if ((duration > officialMaxDuration || hasCharacterReference) && isLocalPath) {
        console.warn(`[SmartFormat] Duration ${duration}s requires Reverse format, but only local image path available. Falling back to Official format (max ${officialMaxDuration}s).`);
        return {
            format: 'official',
            reason: `Local image path detected, cannot use Reverse for ${duration}s videos. Duration will be capped at ${officialMaxDuration}s.`
        };
    }

    // Rule 3: Public URL within official duration → V3 format (simpler JSON API)
    if (isPublicUrl) {
        return {
            format: 'v3',
            reason: 'Public image URL detected, using V3 JSON API'
        };
    }

    // Rule 4: Local path or no image → Official format (supports FormData upload)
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

                // Try to convert local path to public URL for V3/Reverse formats
                const publicImageUrl = toPublicUrl(inputs.startImage);
                const hasPublicUrl = isPublicUrl(publicImageUrl);

                // Smart format selection (uses converted URL for decision making)
                const selection = selectOptimalFormat(modelVariant, {
                    duration: requestedDuration,
                    imageUrl: publicImageUrl, // Use potentially converted URL
                    hasCharacterReference: !!(spec as unknown as Record<string, unknown>).characterReferenceUrl,
                });

                console.log(`[${logPrefix}] Smart selection:`, {
                    selectedFormat: selection.format,
                    reason: selection.reason,
                    requestedDuration,
                    hasImage: !!inputs.startImage,
                    hasPublicUrl,
                    publicImageUrl: publicImageUrl?.substring(0, 80),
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
