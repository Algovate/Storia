/**
 * GPTProto Sora 2 Adapters
 *
 * Supports multiple API formats for GPTProto's Sora 2 video generation:
 * - Official: Standard OpenAI-compatible format (4-12s)
 * - V3: GPTProto JSON format (4-12s, simpler)
 * - Reverse: Extended format with longer durations (10-25s) and character consistency
 *
 * API References:
 * - https://docs.gptproto.com/docs/allapi/OpenAI/sora-2/official-format/
 * - https://docs.gptproto.com/docs/allapi/OpenAI/sora-2/gptproto-format/
 * - https://docs.gptproto.com/docs/allapi/OpenAI/sora-2/reverse-format/
 */

import { VideoAdapter, GenerationResult, TaskStatus, AdapterCapabilities, registerAdapter } from './index';
import { VideoShotSpec } from '@/types/shotSpec';
import { getVideoModelCapabilities } from '@/lib/modelCapabilities';
import * as fs from 'node:fs';
import * as path from 'node:path';

// =============================================================================
// Types
// =============================================================================

type ApiFormat = 'official' | 'v3' | 'reverse';
type ModelVariant = 'sora-2' | 'sora-2-pro';

interface GptprotoAdapterConfig {
    adapterName: string;
    apiFormat: ApiFormat;
    modelVariant: ModelVariant;
    capabilitiesModel: string;
    logPrefix: string;
}

// Official format response
interface OfficialCreateResponse {
    id: string;
    object: string;
    model: string;
    status: string;
    progress: number;
    created_at: number;
    size: string;
    seconds: string;
}

interface OfficialStatusResponse {
    id: string;
    status: 'queued' | 'pending' | 'running' | 'in_progress' | 'completed' | 'failed';
    progress: number;
    soraVideoUrl?: string;
    error?: { message: string; code?: string };
}

// V3/Reverse format response
interface V3CreateResponse {
    code: number;
    message: string;
    data: {
        id: string;
        model: string;
        status: string;
        urls: { get: string };
        createdAt: string;
    };
}

interface V3StatusResponse {
    code: number;
    message: string;
    data: {
        id: string;
        status: 'queued' | 'processing' | 'succeeded' | 'failed';
        outputs?: string[];
        error?: string;
    };
}

// =============================================================================
// API Endpoints
// =============================================================================

const API_ENDPOINTS = {
    official: {
        create: 'https://gptproto.com/v1/videos',
        status: (id: string) => `https://gptproto.com/v1/videos/${id}`,
    },
    v3: {
        'sora-2': {
            create: 'https://gptproto.com/api/v3/openai/sora-2/image-to-video',
            status: (id: string) => `https://gptproto.com/api/v3/predictions/${id}/result`,
        },
        'sora-2-pro': {
            create: 'https://gptproto.com/api/v3/openai/sora-2-pro/image-to-video',
            status: (id: string) => `https://gptproto.com/api/v3/predictions/${id}/result`,
        },
    },
    reverse: {
        'sora-2': {
            create: 'https://gptproto.com/api/v3/openai/reverse/sora-2/image-to-video',
            status: (id: string) => `https://gptproto.com/api/v3/predictions/${id}/result`,
        },
        'sora-2-pro': {
            create: 'https://gptproto.com/api/v3/openai/reverse/sora-2-pro/image-to-video',
            status: (id: string) => `https://gptproto.com/api/v3/predictions/${id}/result`,
        },
    },
};

// =============================================================================
// Duration configurations per format
// =============================================================================

const DURATION_CONFIG = {
    official: {
        'sora-2': [4, 8, 12],
        'sora-2-pro': [4, 8, 12],
    },
    v3: {
        'sora-2': [4, 8, 12],
        'sora-2-pro': [4, 8, 12],
    },
    reverse: {
        'sora-2': [10, 15],
        'sora-2-pro': [10, 15, 25],
    },
};

// =============================================================================
// Adapter Factory
// =============================================================================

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

                // Use the positivePrompt which should already contain rich description
                // The prompt building can happen at the task handler level before calling adapter
                const prompt = inputs.positivePrompt;

                // Snap duration to supported values for this format
                const supportedDurations = DURATION_CONFIG[config.apiFormat][config.modelVariant];
                const duration = snapToNearest(parameters.duration || 5, supportedDurations);

                console.log(`[${config.logPrefix}] Generating video:`, {
                    format: config.apiFormat,
                    model: config.modelVariant,
                    duration,
                    promptLength: prompt.length,
                    hasImage: !!inputs.startImage,
                });

                let result: GenerationResult;

                switch (config.apiFormat) {
                    case 'official':
                        result = await generateOfficial(config, apiKey, prompt, duration, inputs.startImage);
                        break;
                    case 'v3':
                        result = await generateV3(config, apiKey, prompt, duration, inputs.startImage);
                        break;
                    case 'reverse':
                        result = await generateReverse(config, apiKey, prompt, duration, inputs.startImage, spec);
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

        getCapabilities(): AdapterCapabilities {
            const modelCaps = getVideoModelCapabilities(config.capabilitiesModel);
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
// Official Format Implementation
// =============================================================================

async function generateOfficial(
    config: GptprotoAdapterConfig,
    apiKey: string,
    prompt: string,
    duration: number,
    startImage?: string | null
): Promise<GenerationResult> {
    const formData = new FormData();
    formData.append('model', config.modelVariant);
    formData.append('prompt', prompt);
    formData.append('seconds', String(duration));
    formData.append('size', '1280x720');

    // Log the prompt being sent
    console.log(`[${config.logPrefix}] Sending prompt:`, prompt.substring(0, 200));

    if (startImage) {
        const imageBlob = await prepareImageBlob(startImage, config.logPrefix);
        if (imageBlob) {
            formData.append('input_reference', imageBlob, 'input_reference.png');
            console.log(`[${config.logPrefix}] Image attached: ${imageBlob.size} bytes, type: ${imageBlob.type}`);
        } else {
            console.warn(`[${config.logPrefix}] Failed to attach image, generating text-to-video instead`);
        }
    } else {
        console.log(`[${config.logPrefix}] No start image provided, using text-to-video`);
    }

    const response = await fetch(API_ENDPOINTS.official.create, {
        method: 'POST',
        headers: { 'Authorization': apiKey },
        body: formData,
    });

    if (!response.ok) {
        const errorText = await response.text();
        console.error(`[${config.logPrefix}] API error response:`, errorText);
        return { success: false, error: `API error: ${response.status} - ${errorText}` };
    }

    const result = await response.json() as OfficialCreateResponse;
    console.log(`[${config.logPrefix}] API response:`, JSON.stringify(result));

    if (!result.id) {
        return { success: false, error: 'No video ID returned' };
    }

    console.log(`[${config.logPrefix}] Task created: ${result.id}, status: ${result.status}`);

    return {
        success: true,
        taskId: result.id,
        metadata: { format: 'official', model: config.modelVariant, duration, prompt: prompt.substring(0, 100) },
    };
}

async function checkStatusOfficial(
    config: GptprotoAdapterConfig,
    apiKey: string,
    taskId: string
): Promise<TaskStatus> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const response = await fetch(API_ENDPOINTS.official.status(taskId), {
        method: 'GET',
        headers: { 'Authorization': apiKey },
        signal: controller.signal,
    }).finally(() => clearTimeout(timeoutId));

    if (!response.ok) {
        return { status: 'failed', error: `Status check failed: ${response.status}` };
    }

    const result = await response.json() as OfficialStatusResponse;

    console.log(`[${config.logPrefix}] Task ${taskId}:`, result.status, `${result.progress}%`);

    switch (result.status) {
        case 'queued':
        case 'pending':
            return { status: 'pending', progress: result.progress };
        case 'running':
        case 'in_progress':
            return { status: 'processing', progress: result.progress };
        case 'completed':
            // Try soraVideoUrl first, fallback to /content endpoint
            let videoUrl = result.soraVideoUrl;
            if (!videoUrl) {
                // Use /content endpoint as video URL
                videoUrl = `https://gptproto.com/v1/videos/${taskId}/content`;
                console.log(`[${config.logPrefix}] Using /content endpoint for video: ${videoUrl}`);
            }
            return { status: 'completed', assetUrl: videoUrl };
        case 'failed':
            return { status: 'failed', error: result.error?.message || 'Generation failed' };
        default:
            return { status: 'pending' };
    }
}

// =============================================================================
// V3 Format Implementation
// =============================================================================

async function generateV3(
    config: GptprotoAdapterConfig,
    apiKey: string,
    prompt: string,
    duration: number,
    startImage?: string | null
): Promise<GenerationResult> {
    const endpoints = API_ENDPOINTS.v3[config.modelVariant];

    const payload: Record<string, unknown> = {
        prompt,
        duration,
    };

    // V3 format accepts image URL directly
    if (startImage) {
        if (startImage.startsWith('http')) {
            payload.image = startImage;
        } else {
            // For local files, we still need to handle this - for now skip
            console.warn(`[${config.logPrefix}] V3 format requires image URL, local file not supported`);
        }
    }

    const response = await fetch(endpoints.create, {
        method: 'POST',
        headers: {
            'Authorization': apiKey,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        const errorText = await response.text();
        return { success: false, error: `API error: ${response.status} - ${errorText}` };
    }

    const result = await response.json() as V3CreateResponse;

    if (result.code !== 200 || !result.data?.id) {
        return { success: false, error: result.message || 'Failed to create task' };
    }

    console.log(`[${config.logPrefix}] Task created:`, result.data.id);

    return {
        success: true,
        taskId: result.data.id,
        metadata: { format: 'v3', model: config.modelVariant, duration },
    };
}

async function checkStatusV3(
    config: GptprotoAdapterConfig,
    apiKey: string,
    taskId: string
): Promise<TaskStatus> {
    const endpoints = config.apiFormat === 'v3'
        ? API_ENDPOINTS.v3[config.modelVariant]
        : API_ENDPOINTS.reverse[config.modelVariant];

    const response = await fetch(endpoints.status(taskId), {
        method: 'GET',
        headers: { 'Authorization': apiKey },
    });

    if (!response.ok) {
        return { status: 'failed', error: `Status check failed: ${response.status}` };
    }

    const result = await response.json() as V3StatusResponse;

    if (result.code !== 200) {
        return { status: 'failed', error: result.message };
    }

    console.log(`[${config.logPrefix}] Task ${taskId}:`, result.data.status);

    switch (result.data.status) {
        case 'queued':
            return { status: 'pending' };
        case 'processing':
            return { status: 'processing' };
        case 'succeeded':
            const videoUrl = result.data.outputs?.[0];
            if (!videoUrl) {
                return { status: 'failed', error: 'No video URL in output' };
            }
            return { status: 'completed', assetUrl: videoUrl };
        case 'failed':
            return { status: 'failed', error: result.data.error || 'Generation failed' };
        default:
            return { status: 'pending' };
    }
}

// =============================================================================
// Reverse Format Implementation (Long videos + Character consistency)
// =============================================================================

async function generateReverse(
    config: GptprotoAdapterConfig,
    apiKey: string,
    prompt: string,
    duration: number,
    startImage?: string | null,
    spec?: VideoShotSpec
): Promise<GenerationResult> {
    const endpoints = API_ENDPOINTS.reverse[config.modelVariant];

    // Reverse format uses different size notation
    const size = config.modelVariant === 'sora-2-pro' ? 'large' : 'small';
    const orientation = 'landscape'; // Default to landscape, could be made configurable

    const payload: Record<string, unknown> = {
        model: config.modelVariant,
        prompt,
        duration,
        size,
        orientation,
        images: [] as string[],
    };

    // Add start image
    if (startImage && startImage.startsWith('http')) {
        (payload.images as string[]).push(startImage);
    }

    // Character consistency: If we have a character reference video/image
    // This could come from project settings or panel metadata
    const characterUrl = (spec as any)?.characterReferenceUrl;
    if (characterUrl) {
        payload.character_url = characterUrl;
        console.log(`[${config.logPrefix}] Using character reference:`, characterUrl);
    }

    const response = await fetch(endpoints.create, {
        method: 'POST',
        headers: {
            'Authorization': apiKey,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        const errorText = await response.text();
        return { success: false, error: `API error: ${response.status} - ${errorText}` };
    }

    const result = await response.json() as V3CreateResponse;

    if (result.code !== 200 || !result.data?.id) {
        return { success: false, error: result.message || 'Failed to create task' };
    }

    console.log(`[${config.logPrefix}] Reverse task created:`, result.data.id, `duration: ${duration}s`);

    return {
        success: true,
        taskId: result.data.id,
        metadata: { format: 'reverse', model: config.modelVariant, duration, size, orientation },
    };
}

// =============================================================================
// Helper Functions
// =============================================================================

function snapToNearest(value: number, allowed: number[]): number {
    if (allowed.length === 0) return value;
    return allowed.reduce((prev, curr) =>
        Math.abs(curr - value) < Math.abs(prev - value) ? curr : prev
    );
}

async function prepareImageBlob(imagePath: string, logPrefix: string): Promise<Blob | null> {
    try {
        let imageBuffer: Buffer;

        if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
            const response = await fetch(imagePath);
            if (!response.ok) {
                console.error(`[${logPrefix}] Failed to fetch image:`, imagePath);
                return null;
            }
            imageBuffer = Buffer.from(await response.arrayBuffer());
        } else {
            let absolutePath = imagePath;
            if (imagePath.startsWith('/') && !fs.existsSync(imagePath)) {
                absolutePath = path.join(process.cwd(), 'public', imagePath);
            }

            if (!fs.existsSync(absolutePath)) {
                console.error(`[${logPrefix}] Image not found:`, absolutePath);
                return null;
            }

            imageBuffer = fs.readFileSync(absolutePath);
        }

        // Convert to JPEG and resize for better API compatibility
        // GPTProto API handles JPEG better than PNG
        try {
            const sharp = (await import('sharp')).default;
            const processedBuffer = await sharp(imageBuffer)
                .resize(1280, 720, { fit: 'inside', withoutEnlargement: true })
                .jpeg({ quality: 85 })
                .toBuffer();

            console.log(`[${logPrefix}] Image processed: ${imageBuffer.length} -> ${processedBuffer.length} bytes`);
            return new Blob([new Uint8Array(processedBuffer)], { type: 'image/jpeg' });
        } catch (sharpError) {
            // Fallback if sharp is not available
            console.warn(`[${logPrefix}] Sharp not available, using original image format`);
            const ext = path.extname(imagePath).toLowerCase();
            const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
            return new Blob([new Uint8Array(imageBuffer)], { type: mimeType });
        }

    } catch (error) {
        console.error(`[${logPrefix}] Failed to prepare image:`, error);
        return null;
    }
}

// =============================================================================
// Smart Format Selection
// =============================================================================

interface SmartSelectionContext {
    duration: number;
    imageUrl?: string | null;
    hasCharacterReference?: boolean;
}

type SmartFormatResult = {
    format: ApiFormat;
    reason: string;
};

/**
 * Select optimal API format based on scene requirements
 */
function selectOptimalFormat(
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
function createSmartGptprotoAdapter(modelVariant: ModelVariant): VideoAdapter {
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
                    hasCharacterReference: !!(spec as any).characterReferenceUrl,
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
                        result = await generateOfficial(config, apiKey, prompt, duration, inputs.startImage);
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
                // Official format: video_[hex64] (e.g., video_6959ff891e7081919f838ff06278b9c805f87a2dd595f387)
                // V3/Reverse format: video_[uuid] (e.g., video_49c7d9fe-9252-44d8-aa67-f63ba214ceae)
                const isUuidFormat = /video_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(taskId);

                const config: GptprotoAdapterConfig = {
                    adapterName,
                    apiFormat: isUuidFormat ? 'reverse' : 'official',
                    modelVariant,
                    capabilitiesModel: `gptproto-sora-2${modelVariant === 'sora-2-pro' ? '-pro' : ''}`,
                    logPrefix,
                };

                if (isUuidFormat) {
                    // V3/Reverse format - use V3 status endpoint
                    console.log(`[${logPrefix}] Using V3/Reverse status endpoint for UUID format task`);
                    return await checkStatusV3(config, apiKey, taskId);
                } else {
                    // Official format - use official status endpoint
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
                // Use the wider range from reverse format
                maxDuration: Math.max(officialCaps.maxDuration, reverseCaps.maxDuration),
                minDuration: Math.min(officialCaps.minDuration, reverseCaps.minDuration),
                // Combine supported durations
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
