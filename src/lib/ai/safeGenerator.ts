import { unifiedAI as genAI, type AICallContext } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { logger } from "@/lib/infra/logger";
import { sanitizeContent } from "./contentSanitizer";
import { buildContentArray } from "@/lib/ai/config";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "./safetySettings";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";

export interface SafeGenerateOptions {
    /**
     * Model specific key to use for configuration (e.g. "story_parse", "story_script")
     */
    modelKey: string;
    /**
     * Optional override for safety settings
     * @see DEFAULT_TEXT_SAFETY_SETTINGS for the expected format
     */
    // biome-ignore lint/suspicious/noExplicitAny: Safety settings type varies by provider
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
    /**
     * Maximum number of retries for transient errors (default: 2)
     */
    maxRetries?: number;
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
    // biome-ignore lint/suspicious/noExplicitAny: modelKey is a string but getEffectiveModel expects keyof AIModels
    const currentModel = getEffectiveModel(options.modelKey as any, "text");
    const safetySettings = options.safetySettings || DEFAULT_TEXT_SAFETY_SETTINGS;
    const maxRetries = options.maxRetries ?? 2;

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
    let lastError: Error | null = null;

    // Retry loop for transient errors
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            const response = await generate(prompt, attempt > 0);
            const text = response.text || "";

            if (!text.trim()) {
                throw new Error("Empty response from AI");
            }

            return text;
        } catch (error) {
            const err = error as Error & { status?: number; code?: string };
            lastError = err;
            const errorMessage = err.message || String(error);
            const isProhibited = errorMessage.includes("PROHIBITED_CONTENT");
            const isEmpty = errorMessage.includes("Empty response");

            // Handle PROHIBITED_CONTENT and empty responses with sanitization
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
                    throw error; // Throw original error if retry fails
                }
            }

            // Extract status code from error message if not in error object
            let statusCode: number | undefined = err.status;
            if (!statusCode) {
                // Try to parse status from JSON error message
                try {
                    const jsonMatch = errorMessage.match(/"code":\s*(\d+)/);
                    if (jsonMatch) {
                        statusCode = parseInt(jsonMatch[1], 10);
                    }
                } catch {
                    // Ignore parsing errors
                }
            }

            // Check for non-retryable errors
            const isNonRetryable = 
                errorMessage.includes("INVALID_API_KEY") ||
                errorMessage.includes("PERMISSION_DENIED") ||
                errorMessage.includes("quota") ||
                errorMessage.includes("RESOURCE_EXHAUSTED") ||
                statusCode === 401 ||
                statusCode === 403 ||
                statusCode === 429;

            if (isNonRetryable) {
                logger.error(`${logPrefix} Non-retryable error: ${errorMessage}`);
                throw error;
            }

            // Retry on transient errors (500, 503, network errors, etc.)
            const isTransientError = 
                statusCode === 500 ||
                statusCode === 503 ||
                statusCode === 502 ||
                errorMessage.includes("Internal error") ||
                errorMessage.includes("INTERNAL") ||
                errorMessage.includes("UNAVAILABLE") ||
                errorMessage.includes("fetch failed") ||
                errorMessage.includes("ECONNREFUSED") ||
                errorMessage.includes("ENOTFOUND") ||
                errorMessage.includes("timeout") ||
                errorMessage.includes("DEADLINE_EXCEEDED");

            if (isTransientError && attempt < maxRetries) {
                const retryDelay = Math.min(1000 * Math.pow(2, attempt), 5000); // Exponential backoff, max 5s
                logger.warn(`${logPrefix} Attempt ${attempt + 1} failed (${statusCode ? `status ${statusCode}` : 'transient error'}): ${errorMessage}. Retrying in ${retryDelay}ms...`);
                await new Promise(resolve => setTimeout(resolve, retryDelay));
                continue;
            }

            // If not a transient error, throw immediately (don't retry)
            if (!isTransientError) {
                throw error;
            }
        }
    }

    // All retries exhausted
    logger.error(`${logPrefix} Failed after ${maxRetries + 1} attempts: ${lastError?.message}`);
    throw lastError || new Error("Content generation failed after retries");
}
