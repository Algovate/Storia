import { unifiedAI as genAI, type AICallContext } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { logger } from "@/lib/infra/logger";
import { sanitizeContent } from "./contentSanitizer";
import { buildContentArray } from "@/lib/ai/config";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "./safetySettings";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";
import type { ConfigSource } from '@/lib/cli/utils/aiRequestLogger';

export interface SafeGenerateOptions {
    /**
     * Model specific key to use for configuration (e.g. "story_parse", "story_script")
     */
    modelKey: string;
    /**
     * Optional override for safety settings
     */
    safetySettings?: any;
    /**
     * Log prefix for error logging
     */
    logPrefix?: string;
    /**
     * Optional sanitization configuration (episode/series level)
     */
    sanitizationConfig?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    };
}

/**
 * Safely generate content from AI, handling common errors like PROHIBITED_CONTENT
 * by attempting to sanitize the input text and retrying.
 * 
 * @param originalText The original user input text that might trigger safety filters
 * @param createPrompt A function that takes the (potentially sanitized) text and returns the full prompt string
 * @param options Configuration options
 * @returns The response text from the AI
 */
export async function safeGenerateContent(
    originalText: string,
    createPrompt: (text: string) => string | Promise<string>,
    options: SafeGenerateOptions
): Promise<string> {
    const logPrefix = options.logPrefix || "[safeGenerateContent]";
    const currentModel = getEffectiveModel(options.modelKey as any, "text");
    const safetySettings = options.safetySettings || DEFAULT_TEXT_SAFETY_SETTINGS;

    const generate = async (promptText: string, isRetry: boolean = false) => {
        const contents = buildContentArray(promptText);
        
        // Prepare AI call context for verbose logging
        const context: AICallContext = {
            caller: `${logPrefix}${isRetry ? ' (retry)' : ''}`,
            configSource: {
                modelConfig: `config/models.yaml -> ${options.modelKey} (${currentModel})`,
            },
        };
        
        return await genAI.models.generateContent({
            model: currentModel,
            contents,
            config: {
                responseMimeType: "application/json",
                safetySettings,
            },
        }, context);
    };

    const prompt = await Promise.resolve(createPrompt(originalText));

    try {
        const response = await generate(prompt);
        const text = response.text || "";

        if (!text.trim()) {
            throw new Error("Empty response from AI");
        }

        return text;
    } catch (error) {
        const err = error as Error;
        const isProhibited = err.message?.includes("PROHIBITED_CONTENT");
        const isEmpty = err.message?.includes("Empty response");

        if (isProhibited || isEmpty) {
            // Check if sanitization is enabled
            const { getEffectiveSanitizationConfig } = await import("./contentSanitizer");
            const effectiveSanitizeConfig = getEffectiveSanitizationConfig(
                options.sanitizationConfig?.episode,
                options.sanitizationConfig?.series
            );
            const { enabled: sanitizeEnabled } = effectiveSanitizeConfig;

            if (!sanitizeEnabled) {
                logger.warn(`${logPrefix} Content blocked but sanitization is disabled, cannot retry`);
                throw error;
            }

            logger.warn(`${logPrefix} Content blocked or empty (${isProhibited ? "PROHIBITED" : "EMPTY"}). Attempting to sanitize...`);

            try {
                // Sanitize the original text and rebuild prompt
                const sanitizedText = await sanitizeContent(
                    originalText,
                    options.sanitizationConfig?.episode,
                    options.sanitizationConfig?.series
                );

                // Re-create prompt with sanitized text
                const sanitizedPrompt = await Promise.resolve(createPrompt(sanitizedText));

                // Retry generation
                const retryResponse = await generate(sanitizedPrompt, true);
                const retryText = retryResponse.text || "";

                if (!retryText.trim()) {
                    throw new Error("Empty response after sanitization");
                }

                return retryText;
            } catch (sanitizeError) {
                logger.error(`${logPrefix} Sanitization/Retry failed:`, sanitizeError as Error);
                throw error; // Throw original error if retry fails? Or sanitization error? Usually original/sanitization error.
            }
        }

        throw error;
    }
}
