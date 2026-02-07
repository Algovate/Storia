/**
 * Model Capabilities Loader
 *
 * Loads model capabilities from YAML configuration.
 * Server-side only module - uses Node.js built-in modules (fs, path).
 * 
 * Note: This module should only be imported server-side. Client components
 * should use the API route (/api/models) to get model capabilities.
 */

// Runtime check to prevent client-side imports
if (typeof window !== 'undefined') {
    throw new Error(
        'modelCapabilities/loader cannot be imported in client components. ' +
        'Use the /api/models API route instead.'
    );
}

import * as fs from 'node:fs';
import * as path from 'node:path';
import yaml from "js-yaml";
import {
    ImageModelCapabilities,
    VideoModelCapabilities,
    ImageEditModelCapabilities,
    DEFAULT_IMAGE_CAPABILITIES,
    DEFAULT_VIDEO_CAPABILITIES,
    DEFAULT_IMAGE_EDIT_CAPABILITIES,
    VideoModelFamily,
} from './types';

// =============================================================================
// Types for YAML Schema
// =============================================================================

interface ImageModelYaml {
    model_id?: string;
    supports_aspect_ratio: boolean;
    supports_resolution: boolean;
    supports_reference_images: boolean;
    max_reference_images: number;
    default_aspect_ratio: string;
    default_resolution?: string;
    resolution_map?: Record<string, string>;
}

interface VideoModelYaml {
    name?: string;
    provider?: string;
    model_id?: string;
    model_family?: string;
    supports_start_frame: boolean;
    supports_end_frame: boolean;
    supports_reference_image?: boolean;
    supports_character_video_reference?: boolean;
    max_reference_images?: number | null;
    min_duration: number;
    max_duration: number;
    default_duration?: number;
    supported_durations: number[] | null;
    async_generation: boolean;
    resolutions: string[];
    supports_audio: boolean;
    supported_aspect_ratios: string[] | null;
    supports_multi_shot_narrative?: boolean;
}

interface ImageEditModelYaml {
    model_id?: string;
    supports_prompt: boolean;
    supports_source_image: boolean;
    supports_seed?: boolean;
    supports_guidance_scale: boolean;
    default_guidance_scale?: number;
    guidance_scale_range?: { min: number; max: number };
    supported_sizes?: string[];
    default_size?: string;
    supports_watermark?: boolean;
    capabilities?: string[];
    use_cases?: string[];
    label?: string;
    badge?: string;
    description?: string;
}

interface ModelsYamlConfig {
    image_models: Record<string, ImageModelYaml>;
    video_models: Record<string, VideoModelYaml>;
    image_edit_models: Record<string, ImageEditModelYaml>;
    aliases: Record<string, string>;
}

// =============================================================================
// Cached Configuration
// =============================================================================

let cachedConfig: ModelsYamlConfig | null = null;
const imageCapabilitiesCache: Map<string, ImageModelCapabilities> = new Map();
const videoCapabilitiesCache: Map<string, VideoModelCapabilities> = new Map();
const imageEditCapabilitiesCache: Map<string, ImageEditModelCapabilities> = new Map();

/**
 * Load and parse models.yaml configuration
 */
function loadModelsConfig(): ModelsYamlConfig {
    if (cachedConfig) {
        return cachedConfig;
    }

    const configPath = path.join(process.cwd(), 'config', 'models.yaml');

    if (!fs.existsSync(configPath)) {
        console.warn('[ModelCapabilities] models.yaml not found, using defaults');
        cachedConfig = {
            image_models: {},
            video_models: {},
            image_edit_models: {},
            aliases: {},
        };
        return cachedConfig;
    }

    const content = fs.readFileSync(configPath, 'utf-8');
    cachedConfig = yaml.load(content) as ModelsYamlConfig;
    return cachedConfig;
}

/**
 * Resolve model alias to canonical name
 */
function resolveAlias(modelName: string): string {
    const config = loadModelsConfig();
    return config.aliases[modelName] || modelName;
}

// =============================================================================
// Image Model Capabilities
// =============================================================================

/**
 * Convert YAML config to ImageModelCapabilities
 */
function parseImageCapabilities(yamlConfig: ImageModelYaml): ImageModelCapabilities {
    return {
        type: 'image',
        supportsAspectRatio: yamlConfig.supports_aspect_ratio,
        supportsResolution: yamlConfig.supports_resolution,
        supportsReferenceImages: yamlConfig.supports_reference_images,
        maxReferenceImages: yamlConfig.max_reference_images,
        defaultAspectRatio: yamlConfig.default_aspect_ratio,
        defaultResolution: yamlConfig.default_resolution,
        resolutionMap: yamlConfig.resolution_map,
    };
}

/**
 * Get image model capabilities by model name
 * Returns DEFAULT_IMAGE_CAPABILITIES if model is not found (with a warning)
 */
export function getImageModelCapabilities(modelName: string): ImageModelCapabilities {
    // Check cache first
    if (imageCapabilitiesCache.has(modelName)) {
        return imageCapabilitiesCache.get(modelName)!;
    }

    const config = loadModelsConfig();
    const resolvedName = resolveAlias(modelName);

    // Check if model exists in config
    const yamlConfig = config.image_models[resolvedName];
    if (yamlConfig) {
        const caps = parseImageCapabilities(yamlConfig);
        imageCapabilitiesCache.set(modelName, caps);
        return caps;
    }

    // Fuzzy match for partial model names OR match by model_id
    for (const [key, value] of Object.entries(config.image_models)) {
        if (modelName.includes(key) || key.includes(modelName) || value.model_id === modelName) {
            const caps = parseImageCapabilities(value);
            imageCapabilitiesCache.set(modelName, caps);
            return caps;
        }
    }

    // WARN: User requested strict error instead of fallback
    throw new Error(`[modelCapabilities] Unknown image model: "${modelName}". Please ensure it is defined in config/models.yaml`);
}

/**
 * Check if an image model is registered in the configuration
 */
export function isKnownImageModel(modelName: string): boolean {
    const config = loadModelsConfig();
    const resolvedName = resolveAlias(modelName);

    // Direct match
    if (config.image_models[resolvedName]) return true;

    // Fuzzy match
    for (const key of Object.keys(config.image_models)) {
        if (modelName.includes(key) || key.includes(modelName)) {
            return true;
        }
    }

    return false;
}

// =============================================================================
// Image Edit Model Capabilities
// =============================================================================

/**
 * Convert YAML config to ImageEditModelCapabilities
 */
function parseImageEditCapabilities(yamlConfig: ImageEditModelYaml): ImageEditModelCapabilities {
    return {
        type: 'image-edit',
        supportsPrompt: yamlConfig.supports_prompt,
        supportsSourceImage: yamlConfig.supports_source_image,
        supportsSeed: yamlConfig.supports_seed,
        supportsGuidanceScale: yamlConfig.supports_guidance_scale,
        defaultGuidanceScale: yamlConfig.default_guidance_scale,
        guidanceScaleRange: yamlConfig.guidance_scale_range,
        supportedSizes: yamlConfig.supported_sizes,
        defaultSize: yamlConfig.default_size,
        supportsWatermark: yamlConfig.supports_watermark,
        capabilities: yamlConfig.capabilities,
        useCases: yamlConfig.use_cases,
        label: yamlConfig.label,
        badge: yamlConfig.badge,
        description: yamlConfig.description,
    };
}

/**
 * Get image edit model capabilities by model name
 */
export function getImageEditModelCapabilities(modelName: string): ImageEditModelCapabilities {
    // Check cache first
    if (imageEditCapabilitiesCache.has(modelName)) {
        return imageEditCapabilitiesCache.get(modelName)!;
    }

    const config = loadModelsConfig();
    const resolvedName = resolveAlias(modelName);

    // Check if model exists in config
    const yamlConfig = config.image_edit_models[resolvedName];
    if (yamlConfig) {
        const caps = parseImageEditCapabilities(yamlConfig);
        imageEditCapabilitiesCache.set(modelName, caps);
        return caps;
    }

    // Fuzzy match for partial model names OR match by model_id
    for (const [key, value] of Object.entries(config.image_edit_models)) {
        if (modelName.includes(key) || key.includes(modelName) || value.model_id === modelName) {
            const caps = parseImageEditCapabilities(value);
            imageEditCapabilitiesCache.set(modelName, caps);
            return caps;
        }
    }

    // WARN: User requested strict error instead of fallback
    throw new Error(`[modelCapabilities] Unknown image edit model: "${modelName}". Please ensure it is defined in config/models.yaml`);
}

/**
 * Check if an image edit model is registered in the configuration
 */
export function isKnownImageEditModel(modelName: string): boolean {
    const config = loadModelsConfig();
    const resolvedName = resolveAlias(modelName);

    // Direct match
    if (config.image_edit_models[resolvedName]) return true;

    // Fuzzy match
    for (const key of Object.keys(config.image_edit_models)) {
        if (modelName.includes(key) || key.includes(modelName)) {
            return true;
        }
    }

    return false;
}

// =============================================================================
// Video Model Capabilities
// =============================================================================

/**
 * Convert YAML config to VideoModelCapabilities
 * 
 * Multi-shot narrative type is automatically inferred:
 * - If supports_multi_shot_narrative && supports_reference_image -> 'text+image'
 * - If supports_multi_shot_narrative && !supports_reference_image -> 'text'
 * - Otherwise -> null
 */
function parseVideoCapabilities(yamlConfig: VideoModelYaml): VideoModelCapabilities {
    // Auto-infer multi-shot narrative type from capabilities
    // Rule: 
    //   - If supports_multi_shot_narrative && supports_reference_image -> 'text+image'
    //   - If supports_multi_shot_narrative && !supports_reference_image -> 'text'
    //   - Otherwise -> null
    let multiShotNarrativeType: 'text' | 'text+image' | null = null;
    if (yamlConfig.supports_multi_shot_narrative) {
        multiShotNarrativeType = yamlConfig.supports_reference_image ? 'text+image' : 'text';
    }

    // Auto-infer supportsMultipleReferenceImages from max_reference_images
    // Supports multiple reference images if:
    //   - supports_reference_image is true AND
    //   - max_reference_images is null (unlimited) OR undefined OR > 1
    // Note: If supports_reference_image is false, max_reference_images is ignored
    const supportsReferenceImage = yamlConfig.supports_reference_image ?? false;
    const supportsMultipleReferenceImages = supportsReferenceImage &&
        (yamlConfig.max_reference_images === null ||
            yamlConfig.max_reference_images === undefined ||
            yamlConfig.max_reference_images > 1);

    // Only include maxReferenceImages if supports_reference_image is true
    const maxReferenceImages = supportsReferenceImage ? yamlConfig.max_reference_images : undefined;

    return {
        type: 'video',
        modelFamily: (yamlConfig.model_family || 'other') as VideoModelFamily,
        supportsStartFrame: yamlConfig.supports_start_frame,
        supportsEndFrame: yamlConfig.supports_end_frame,
        supportsReferenceImage: supportsReferenceImage,
        supportsCharacterVideoReference: yamlConfig.supports_character_video_reference,
        supportsMultipleReferenceImages,
        maxReferenceImages,
        minDuration: yamlConfig.min_duration,
        maxDuration: yamlConfig.max_duration,
        defaultDuration: yamlConfig.default_duration,
        supportedDurations: yamlConfig.supported_durations || undefined,
        asyncGeneration: yamlConfig.async_generation,
        resolutions: yamlConfig.resolutions,
        supportsAudio: yamlConfig.supports_audio,
        supportedAspectRatios: yamlConfig.supported_aspect_ratios || undefined,
        supportsMultiShotNarrative: yamlConfig.supports_multi_shot_narrative,
        multiShotNarrativeType,
    };
}

/**
 * Get video model capabilities by model name
 * Returns DEFAULT_VIDEO_CAPABILITIES if model is not found (with a warning)
 */
export function getVideoModelCapabilities(modelName: string): VideoModelCapabilities {
    // Check cache first
    if (videoCapabilitiesCache.has(modelName)) {
        return videoCapabilitiesCache.get(modelName)!;
    }

    const config = loadModelsConfig();
    const resolvedName = resolveAlias(modelName);

    // Check if model exists in config
    const yamlConfig = config.video_models[resolvedName];
    if (yamlConfig) {
        const caps = parseVideoCapabilities(yamlConfig);
        videoCapabilitiesCache.set(modelName, caps);
        return caps;
    }

    // Fuzzy match for partial model names OR match by model_id
    for (const [key, value] of Object.entries(config.video_models)) {
        if (modelName.includes(key) || key.includes(modelName) || value.model_id === modelName) {
            const caps = parseVideoCapabilities(value);
            videoCapabilitiesCache.set(modelName, caps);
            return caps;
        }
    }

    // WARN: User requested strict error instead of fallback
    throw new Error(`[modelCapabilities] Unknown video model: "${modelName}". Please ensure it is defined in config/models.yaml`);
}

/**
 * Check if a video model is registered in the configuration
 */
export function isKnownVideoModel(modelName: string): boolean {
    const config = loadModelsConfig();
    const resolvedName = resolveAlias(modelName);

    // Direct match
    if (config.video_models[resolvedName]) return true;

    // Fuzzy match
    for (const key of Object.keys(config.video_models)) {
        if (modelName.includes(key) || key.includes(modelName)) {
            return true;
        }
    }

    return false;
}

/**
 * Get all registered image model names
 */
export function getRegisteredImageModels(): string[] {
    const config = loadModelsConfig();
    return Object.keys(config.image_models);
}

/**
 * Get all registered video model names
 */
export function getRegisteredVideoModels(): string[] {
    const config = loadModelsConfig();
    return Object.keys(config.video_models);
}

/**
 * Get all registered image edit model names
 */
export function getRegisteredImageEditModels(): string[] {
    const config = loadModelsConfig();
    return Object.keys(config.image_edit_models);
}

/**
 * Get video model information (name and provider) from config
 * Uses the same matching logic as getVideoModelCapabilities for consistency
 */
export function getVideoModelInfo(modelId: string): { name?: string; provider?: string; modelId: string } {
    const config = loadModelsConfig();
    const resolvedName = resolveAlias(modelId);

    // Direct match: check if model exists in config
    const yamlConfig = config.video_models[resolvedName];
    if (yamlConfig) {
        return {
            name: yamlConfig.name,
            provider: yamlConfig.provider,
            modelId: yamlConfig.model_id || resolvedName
        };
    }

    // Fuzzy match: partial model names or match by model_id
    for (const [key, value] of Object.entries(config.video_models)) {
        if (modelId.includes(key) || key.includes(modelId) || value.model_id === modelId) {
            return {
                name: value.name,
                provider: value.provider,
                modelId: value.model_id || key
            };
        }
    }

    // Fallback: model not found in config, return basic info
    return {
        name: undefined,
        provider: undefined,
        modelId
    };
}

// =============================================================================
// Clear Cache (for testing/hot reload)
// =============================================================================

export function clearCapabilitiesCache(): void {
    cachedConfig = null;
    imageCapabilitiesCache.clear();
    videoCapabilitiesCache.clear();
    imageEditCapabilitiesCache.clear();
}
