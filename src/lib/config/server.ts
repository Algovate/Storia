/**
 * Server-side Configuration Loader
 * 
 * This module contains server-only configuration loading from YAML files.
 * DO NOT import this directly in client-side code or components.
 * 
 * For client-side code, use the static exports from @/lib/config instead.
 */

import * as path from "node:path";
import { getAppConfig } from "./loader";

export {
    // Config getters (server-side only)
    getAppConfig,
    getProvidersConfig,
    getAIConfig,
    getAudioConfig,
    getLoggingConfig,
    getSoraTemplatesConfig,
    getStandardTemplatesConfig,
    getStoryParseTemplatesConfig,
    getGridTemplatesConfig,
    reloadConfig,

    // Environment variable helpers
    getEnv,
    getRequiredEnv,
    getEnvInt,
    getEnvFloat,
    validateRequiredEnvVars,
    isServiceConfigured,
    SENSITIVE_ENV_VARS,

    // AI model helpers
    getEffectiveModel,

    // Types
    type AppConfig,
    type ProvidersConfig,
    type AIConfig,
    type AudioConfig,
    type AnalysisConfig,
    type SoraTemplatesConfig,
    type StandardTemplatesConfig,
    type StoryParseTemplatesConfig,
    type GridTemplatesConfig,
    type ServerConfig,
    type StorageConfig,
    type AspectRatio,
    type StylePreset,
    getAnalysisConfig,

    // Video types and getters
    getVideoConfig,
    type VideoConfig,
    getGridConfig,
    type GridConfig,
} from "./loader";

// =============================================================================
// Storage Path Helpers
// =============================================================================

/**
 * Get the configured storage path for images, with fallback to default
 */
export function getStorageImagesPath(): string {
    const config = getAppConfig();
    return config.storage.public_images_path || "public/images";
}

/**
 * Get the configured storage path for videos, with fallback to default
 */
export function getStorageVideoPath(): string {
    const config = getAppConfig();
    return config.storage.public_video_path || "public/video";
}

/**
 * Get the configured storage path for audio, with fallback to default
 */
export function getStorageAudioPath(): string {
    const config = getAppConfig();
    return config.storage.public_audio_path || "public/audio";
}

/**
 * Get the configured storage path for exports, with fallback to default
 */
export function getStorageExportsPath(): string {
    const config = getAppConfig();
    return config.storage.public_exports_path || "public/exports";
}

/**
 * Get the absolute filesystem path for images storage
 */
export function getStorageImagesAbsolutePath(): string {
    return path.join(process.cwd(), getStorageImagesPath());
}

/**
 * Get the absolute filesystem path for videos storage
 */
export function getStorageVideoAbsolutePath(): string {
    return path.join(process.cwd(), getStorageVideoPath());
}

/**
 * Get the absolute filesystem path for audio storage
 */
export function getStorageAudioAbsolutePath(): string {
    return path.join(process.cwd(), getStorageAudioPath());
}

/**
 * Get the absolute filesystem path for exports storage
 */
export function getStorageExportsAbsolutePath(): string {
    return path.join(process.cwd(), getStorageExportsPath());
}
