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
    getProvidersConfig,
    getAIConfig,
    getAudioConfig,
    getLoggingConfig,
    getSoraTemplatesConfig,
    getStandardTemplatesConfig,
    getStoryParseTemplatesConfig,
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
    type ServerConfig,
    type StorageConfig,
    type AspectRatio,
    type StylePreset,
    getAnalysisConfig,

    // Video types and getters
    getVideoConfig,
    type VideoConfig,
} from "./loader";
