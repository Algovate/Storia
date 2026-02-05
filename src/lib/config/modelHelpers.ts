/**
 * Model Configuration Helper Functions
 * 
 * Utility functions for working with AI model configuration.
 * These helpers simplify common patterns and improve error handling.
 */

import { getAIConfig } from "./loader";
import type { AIModels } from "./loader";

export type ModelFunction = keyof AIModels;

/**
 * Get the configured model for a function with optional fallback support.
 * 
 * If the configured model is null/undefined and a fallback is provided,
 * logs a warning and returns the fallback.
 * 
 * @param functionName - The model function name from config
 * @param fallback - Optional fallback model name
 * @returns The configured model name or fallback
 * @throws Error if model is not configured and no fallback provided
 * 
 * @example
 * ```typescript
 * // With fallback (logs warning if using fallback)
 * const model = getModelWithFallback("image_generation", "gemini-3-flash");
 * 
 * // Without fallback (throws if not configured)
 * const model = getModelWithFallback("image_generation");
 * ```
 */
export function getModelWithFallback(
    functionName: ModelFunction,
    fallback?: string
): string {
    const aiConfig = getAIConfig();
    const configuredModel = aiConfig.models[functionName];

    if (!configuredModel) {
        if (fallback) {
            console.warn(
                `[ModelConfig] Model not configured for '${functionName}', using fallback: ${fallback}. ` +
                `Please add '${functionName}' to config/ai.yaml models section.`
            );
            return fallback;
        }

        throw new Error(
            `Model configuration missing for function: ${functionName}. ` +
            `Please add '${functionName}: <model-name>' to the 'models:' section in config/ai.yaml.`
        );
    }

    return configuredModel;
}

/**
 * Get model from optional override or fall back to configured default.
 * 
 * Common pattern: `options.model || getEffectiveModel("some_function")`
 * This helper consolidates that pattern and provides better error context.
 * 
 * @param override - Optional model override (from user input, options, etc.)
 * @param defaultFunction - The default model function to use if override is not provided
 * @returns The override model or the configured default model
 * @throws Error if default model is not configured
 * 
 * @example
 * ```typescript
 * // Before:
 * const model = input.model || getEffectiveModel("shot_timeline_analysis");
 * 
 * // After:
 * const model = getModelOrDefault(input.model, "shot_timeline_analysis");
 * ```
 */
export function getModelOrDefault(
    override: string | null | undefined,
    defaultFunction: ModelFunction
): string {
    if (override) {
        return override;
    }

    const aiConfig = getAIConfig();
    const configuredModel = aiConfig.models[defaultFunction];

    if (!configuredModel) {
        throw new Error(
            `Model configuration missing for function: ${defaultFunction}. ` +
            `Please add '${defaultFunction}: <model-name>' to the 'models:' section in config/ai.yaml.`
        );
    }

    return configuredModel;
}

/**
 * Validate that all required model functions are configured.
 * 
 * Useful for startup checks and diagnostics.
 * 
 * @returns Validation result with lists of missing and configured models
 * 
 * @example
 * ```typescript
 * const result = validateModelConfiguration();
 * if (!result.valid) {
 *     console.error("Missing models:", result.missing);
 * }
 * ```
 */
export function validateModelConfiguration(): {
    valid: boolean;
    missing: ModelFunction[];
    configured: ModelFunction[];
} {
    const aiConfig = getAIConfig();
    const allFunctions = Object.keys(aiConfig.models) as ModelFunction[];

    const missing: ModelFunction[] = [];
    const configured: ModelFunction[] = [];

    for (const functionName of allFunctions) {
        const model = aiConfig.models[functionName];
        if (!model) {
            missing.push(functionName);
        } else {
            configured.push(functionName);
        }
    }

    return {
        valid: missing.length === 0,
        missing,
        configured,
    };
}

/**
 * Get all configured model functions and their assigned models.
 * 
 * @returns Record of function names to model names (excluding null/undefined)
 * 
 * @example
 * ```typescript
 * const models = getConfiguredModels();
 * // { image_generation: "doubao-seedream-4-5", ... }
 * ```
 */
export function getConfiguredModels(): Record<string, string> {
    const aiConfig = getAIConfig();
    const result: Record<string, string> = {};

    for (const [key, value] of Object.entries(aiConfig.models)) {
        if (value) {
            result[key] = value;
        }
    }

    return result;
}
