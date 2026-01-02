/**
 * Server-side Configuration Loader
 * 
 * This module contains server-only configuration loading from YAML files.
 * DO NOT import this directly in client-side code or components.
 * 
 * For client-side code, use the static exports from @/lib/config instead.
 */

export {
    // Config getters (server-side only)
    getAppConfig,
    getServicesConfig,
    getAIConfig,
    getAudioConfig,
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
    type ServicesConfig,
    type AIConfig,
    type AudioConfig,
    type ServerConfig,
    type StorageConfig,
    type AspectRatio,
    type StylePreset,
} from "./loader";
