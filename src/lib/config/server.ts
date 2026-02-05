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
import prisma from "@/lib/infra/db";

export {
    // Config getters (server-side only)
    getAppConfig,
    getProvidersConfig,
    getAIConfig,
    getAudioConfig,
    getArtifactConfig,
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
    type ArtifactConfig,
    type ArtifactManagementConfig,
    type ArtifactLimitsConfig,
    type ArtifactCleanupConfig,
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

export {
    // Model helper utilities
    getModelWithFallback,
    getModelOrDefault,
    validateModelConfiguration,
    getConfiguredModels,
    type ModelFunction,
} from "./modelHelpers";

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

// =============================================================================
// System Settings
// =============================================================================

/**
 * Get system settings from database
 * Returns null if settings don't exist (shouldn't happen after migration)
 */
export async function getSystemSettings(): Promise<{ audioEnabled: boolean; updatedAt: Date; updatedBy: string | null } | null> {
    try {
        const settings = await prisma.systemSettings.findUnique({
            where: { id: "system" },
        });
        return settings;
    } catch (error) {
        console.error("[SystemSettings] Failed to load system settings:", error);
        return null;
    }
}

/**
 * Check if audio features are enabled
 * Priority: Database settings > Config file default
 * @returns true if audio is enabled, false otherwise
 */
export async function isAudioEnabled(): Promise<boolean> {
    try {
        // Try to get from database first
        const dbSettings = await getSystemSettings();
        if (dbSettings !== null) {
            return dbSettings.audioEnabled;
        }

        // Fallback to config file
        const appConfig = getAppConfig();
        return appConfig.audio?.enabled ?? true; // Default to true if not specified
    } catch (error) {
        console.error("[SystemSettings] Failed to check audio enabled status:", error);
        // On error, default to enabled to avoid breaking existing functionality
        return true;
    }
}

/**
 * Update system settings (admin only)
 */
export async function updateSystemSettings(data: { audioEnabled?: boolean; updatedBy?: string }): Promise<void> {
    try {
        // Build update object only with defined fields to avoid setting undefined values
        const updateData: { audioEnabled?: boolean; updatedBy?: string; updatedAt: Date } = {
            updatedAt: new Date(),
        };

        // Only include audioEnabled if it's explicitly provided (not undefined)
        if (data.audioEnabled !== undefined) {
            updateData.audioEnabled = data.audioEnabled;
        }

        // Only include updatedBy if it's provided
        if (data.updatedBy !== undefined) {
            updateData.updatedBy = data.updatedBy;
        }

        await prisma.systemSettings.upsert({
            where: { id: "system" },
            update: updateData,
            create: {
                id: "system",
                audioEnabled: data.audioEnabled ?? true,
                updatedBy: data.updatedBy,
            },
        });
    } catch (error) {
        console.error("[SystemSettings] Failed to update system settings:", error);
        throw error;
    }
}
