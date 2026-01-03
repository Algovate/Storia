/**
 * Model Capabilities Loader
 *
 * Loads model capabilities from YAML configuration.
 * Server-side only module.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import yaml from "js-yaml";
import {
    ImageModelCapabilities,
    VideoModelCapabilities,
    DEFAULT_IMAGE_CAPABILITIES,
    DEFAULT_VIDEO_CAPABILITIES,
} from './types';

// =============================================================================
// Types for YAML Schema
// =============================================================================

interface ImageModelYaml {
    supports_aspect_ratio: boolean;
    supports_resolution: boolean;
    supports_reference_images: boolean;
    max_reference_images: number;
    default_aspect_ratio: string;
}

interface VideoModelYaml {
    supports_start_frame: boolean;
    supports_end_frame: boolean;
    min_duration: number;
    max_duration: number;
    supported_durations: number[] | null;
    async_generation: boolean;
    resolutions: string[];
    supports_audio: boolean;
    supported_aspect_ratios: string[] | null;
}

interface ModelsYamlConfig {
    image_models: Record<string, ImageModelYaml>;
    video_models: Record<string, VideoModelYaml>;
    aliases: Record<string, string>;
}

// =============================================================================
// Cached Configuration
// =============================================================================

let cachedConfig: ModelsYamlConfig | null = null;
const imageCapabilitiesCache: Map<string, ImageModelCapabilities> = new Map();
const videoCapabilitiesCache: Map<string, VideoModelCapabilities> = new Map();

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

    // Fuzzy match for partial model names
    for (const [key, value] of Object.entries(config.image_models)) {
        if (modelName.includes(key) || key.includes(modelName)) {
            const caps = parseImageCapabilities(value);
            imageCapabilitiesCache.set(modelName, caps);
            return caps;
        }
    }

    // Warn about unknown model and return defaults
    console.warn(`[modelCapabilities] Unknown image model: "${modelName}", using defaults`);
    return DEFAULT_IMAGE_CAPABILITIES;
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
// Video Model Capabilities
// =============================================================================

/**
 * Convert YAML config to VideoModelCapabilities
 */
function parseVideoCapabilities(yamlConfig: VideoModelYaml): VideoModelCapabilities {
    return {
        type: 'video',
        supportsStartFrame: yamlConfig.supports_start_frame,
        supportsEndFrame: yamlConfig.supports_end_frame,
        minDuration: yamlConfig.min_duration,
        maxDuration: yamlConfig.max_duration,
        supportedDurations: yamlConfig.supported_durations || undefined,
        asyncGeneration: yamlConfig.async_generation,
        resolutions: yamlConfig.resolutions,
        supportsAudio: yamlConfig.supports_audio,
        supportedAspectRatios: yamlConfig.supported_aspect_ratios || undefined,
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

    // Fuzzy match for partial model names
    for (const [key, value] of Object.entries(config.video_models)) {
        if (modelName.includes(key) || key.includes(modelName)) {
            const caps = parseVideoCapabilities(value);
            videoCapabilitiesCache.set(modelName, caps);
            return caps;
        }
    }

    // Warn about unknown model and return defaults
    console.warn(`[modelCapabilities] Unknown video model: "${modelName}", using defaults`);
    return DEFAULT_VIDEO_CAPABILITIES;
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

// =============================================================================
// Clear Cache (for testing/hot reload)
// =============================================================================

export function clearCapabilitiesCache(): void {
    cachedConfig = null;
    imageCapabilitiesCache.clear();
    videoCapabilitiesCache.clear();
}
