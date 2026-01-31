
import { DEFAULT_IMAGE_MODEL } from "@/lib/config/constants";
import { getEffectiveModel } from "@/lib/config/server";
import { sanitizeGenerationText, sanitizePromptConstraints } from "../generationSanitizer"; // Relative to src/lib/ai/generation is ../generationSanitizer
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";
import type { PromptConstraints, HighFidelityOptions } from "./types";
import { getPanelCinematicPrompt } from "@/types/cinematic";

export async function logImageAudit(
    episodeId: string | undefined,
    action: string,
    input: string,
    output: string | null,
    metadata?: Record<string, unknown>
) {
    if (!episodeId) return;
    try {
        // Extract durationMs and startTime from metadata
        const durationMs = metadata?.durationMs as number | undefined;
        if (!durationMs) {
            // Use director audit when duration tracking is not available
            const { logDirectorAudit } = await import("@/lib/audit/directorAudit");
            logDirectorAudit({
                episodeId,
                type: "image_director",
                action,
                input,
                output: output || undefined,
                metadata
            });
            return;
        }

        // Use audit helper with calculated start time
        const startTime = performance.now() - durationMs;
        const { imageAudit } = await import("@/lib/audit/auditHelper");
        // Remove durationMs from metadata for logging
        const restMetadata = { ...metadata };
        delete restMetadata.durationMs;
        imageAudit.log(action, episodeId, startTime, input, output, restMetadata);
    } catch (e) {
        console.warn("Failed to log image audit", e);
    }
}

/**
 * Helper to determine model override from input string
 */
export function getTargetModel(imageGenModel?: string): string {
    return imageGenModel || DEFAULT_IMAGE_MODEL;
}

/**
 * Get target model with high fidelity override support
 */
export function getTargetModelWithHighFidelity(
    imageGenModel?: string,
    highFidelityOptions?: HighFidelityOptions | null
): string {
    let targetModel = getTargetModel(imageGenModel);

    if (highFidelityOptions?.enabled) {
        const hifiModel = getEffectiveModel("high_fidelity_image_generation", "high_fidelity_image");
        if (hifiModel) {
            targetModel = hifiModel;
        }
    }

    return targetModel;
}

/**
 * Prepare style reference images array from string array
 */
export function prepareStyleReferenceImages(
    styleReferenceImages?: string[],
    maxImages?: number
): Array<{ data: string; mimeType: string; label: string }> | undefined {
    if (!styleReferenceImages || styleReferenceImages.length === 0) {
        return undefined;
    }

    const effectiveImages = maxImages
        ? styleReferenceImages.slice(0, maxImages)
        : styleReferenceImages;

    return effectiveImages.map((img, idx) => ({
        data: img,
        mimeType: "image/png",
        label: `style_ref_${idx}`
    }));
}

/**
 * Sanitize multiple text inputs in parallel
 */
export async function sanitizeTexts(
    texts: Array<{ value: string | null | undefined; key: string }>
): Promise<Record<string, string>> {
    const sanitized = await Promise.all(
        texts.map(({ value, key }) =>
            value ? sanitizeGenerationText(value).then(s => ({ key, value: s || value })) : Promise.resolve({ key, value: value || "" })
        )
    );

    return sanitized.reduce((acc, { key, value }) => {
        acc[key] = value;
        return acc;
    }, {} as Record<string, string>);
}

/**
 * Pre-sanitize panel inputs if lazy sanitize is disabled
 */
export async function preSanitizePanelInputs(
    action: string,
    characterDescription: string,
    dialogue: string | null | undefined,
    narration: string | null | undefined,
    globalNegativePrompt: string | null | undefined,
    promptConstraints: PromptConstraints | null | undefined,
    episodeConfig?: EpisodeSanitizationConfig | null,
    seriesConfig?: SeriesSanitizationConfig | null,
    enableLazySanitize?: boolean,
    sanitizeEnabled?: boolean
): Promise<{
    action: string;
    characterDescription: string;
    dialogue: string | null;
    narration: string | null;
    globalNegativePrompt: string | null;
    promptConstraints: PromptConstraints | null;
}> {
    let sanitizedInputs = {
        action,
        characterDescription,
        dialogue: dialogue || null,
        narration: narration || null,
        globalNegativePrompt: globalNegativePrompt || null,
        promptConstraints: promptConstraints || null
    };

    if (!enableLazySanitize && sanitizeEnabled) {
        const { debug } = await import('@/lib/cli/utils/logger').catch(() => ({ debug: () => { } }));
        debug("[generatePanelImage] Pre-sanitizing inputs (enableLazySanitize = false)");

        const [sAction, sCharDesc, sDialogue, sNarration, sGlobalNegative, sConstraints] = await Promise.all([
            sanitizeGenerationText(action, episodeConfig, seriesConfig),
            sanitizeGenerationText(characterDescription, episodeConfig, seriesConfig),
            dialogue ? sanitizeGenerationText(dialogue, episodeConfig, seriesConfig) : Promise.resolve(null),
            narration ? sanitizeGenerationText(narration, episodeConfig, seriesConfig) : Promise.resolve(null),
            globalNegativePrompt ? sanitizeGenerationText(globalNegativePrompt, episodeConfig, seriesConfig) : Promise.resolve(null),
            promptConstraints ? sanitizePromptConstraints(promptConstraints, episodeConfig, seriesConfig) : Promise.resolve(null)
        ]);

        sanitizedInputs = {
            action: sAction || action,
            characterDescription: sCharDesc || characterDescription,
            dialogue: sDialogue || dialogue || null,
            narration: sNarration || narration || null,
            globalNegativePrompt: sGlobalNegative || globalNegativePrompt || null,
            promptConstraints: sConstraints || promptConstraints || null
        };
    }

    return sanitizedInputs;
}

/**
 * Check if error is a sensitive content error
 */
export function isSensitiveContentError(error: Error): boolean {
    return !!(
        error.message?.includes("SensitiveContent") ||
        error.message?.includes("sensitive information") ||
        error.message?.includes("400")
    );
}

/**
 * Handle generation with retry on sensitive content error
 */
export async function generateWithRetry<T>(
    generationFn: () => Promise<T>,
    retryFn: () => Promise<T>,
    options: {
        enableLazySanitize: boolean;
        sanitizeEnabled: boolean;
        episodeId?: string;
        targetModel: string;
        retryAttempt?: number;
        action: string;
    }
): Promise<T> {
    const startTime = Date.now();

    try {
        const result = await generationFn();
        const { debug } = await import('@/lib/cli/utils/logger').catch(() => ({ debug: () => { } }));
        const resultObj = result as { prompt?: string;[key: string]: unknown };
        debug(`[${options.action}] Generation successful. Result keys: ${Object.keys(resultObj).join(',')}`);
        await logImageAudit(
            options.episodeId,
            options.action,
            resultObj.prompt || "unknown",
            "Image generated",
            { model: options.targetModel, durationMs: Date.now() - startTime, attempt: options.retryAttempt }
        );
        return result;
    } catch (error) {
        const err = error as Error;

        // Check for sensitive content error
        if (isSensitiveContentError(err)) {
            // If we already pre-sanitized and still got an error, don't retry
            if (!options.enableLazySanitize || !options.sanitizeEnabled) {
                if (!options.sanitizeEnabled) {
                    console.warn(`[${options.action}] Content blocked but sanitization is disabled, cannot retry`);
                } else {
                    console.warn(`[${options.action}] Content blocked even after pre-sanitization`);
                }
                throw error;
            }

            console.warn(`[${options.action}] Sensitive content detected. Sanitizing inputs and retrying...`);

            try {
                const { debug } = await import('@/lib/cli/utils/logger').catch(() => ({ debug: () => { } }));
                debug(`[${options.action}] Retrying with sanitized content`);
                const retryStartTime = Date.now();
                const result = await retryFn();
                const retryResultObj = result as { prompt?: string;[key: string]: unknown };
                await logImageAudit(
                    options.episodeId,
                    options.action,
                    retryResultObj.prompt || "unknown",
                    "Image generated (retry)",
                    { model: options.targetModel, durationMs: Date.now() - retryStartTime, attempt: options.retryAttempt, sanitized: true }
                );
                return result;
            } catch (retryErr) {
                // Only log error message to avoid leaking base64 data
                const retryErrorMessage = retryErr instanceof Error ? retryErr.message : String(retryErr);
                console.error(`[${options.action}] Retry with sanitized content failed:`, retryErrorMessage);
                throw error; // Throw original error if retry fails
            }
        }

        throw error;
    }
}

/**
 * Sanitize inputs for retry after sensitive content error
 */
export async function sanitizeInputsForRetry(
    action: string,
    characterDescription: string,
    dialogue: string | null | undefined,
    narration: string | null | undefined,
    globalNegativePrompt: string | null | undefined,
    promptConstraints: PromptConstraints | null | undefined,
    episodeConfig?: EpisodeSanitizationConfig | null,
    seriesConfig?: SeriesSanitizationConfig | null
): Promise<{
    action: string;
    characterDescription: string;
    dialogue: string | null;
    narration: string | null;
    globalNegativePrompt: string | null;
    promptConstraints: PromptConstraints | null;
}> {
    const [rsAction, rsCharDesc, rsDialogue, rsNarration, rsGlobalNegative] = await Promise.all([
        sanitizeGenerationText(action, episodeConfig, seriesConfig),
        sanitizeGenerationText(characterDescription, episodeConfig, seriesConfig),
        dialogue ? sanitizeGenerationText(dialogue, episodeConfig, seriesConfig) : Promise.resolve(null),
        narration ? sanitizeGenerationText(narration, episodeConfig, seriesConfig) : Promise.resolve(null),
        globalNegativePrompt ? sanitizeGenerationText(globalNegativePrompt, episodeConfig, seriesConfig) : Promise.resolve(null)
    ]);

    const retrySanitizedConstraints = promptConstraints
        ? await sanitizePromptConstraints(promptConstraints, episodeConfig, seriesConfig)
        : null;

    return {
        action: rsAction || action,
        characterDescription: rsCharDesc || characterDescription,
        dialogue: rsDialogue || dialogue || null,
        narration: rsNarration || narration || null,
        globalNegativePrompt: rsGlobalNegative || globalNegativePrompt || null,
        promptConstraints: retrySanitizedConstraints
    };
}

/**
 * Sanitize panel generation inputs
 */
export async function sanitizePanelInputs(
    action: string,
    characterDescription: string,
    dialogue: string | null | undefined,
    narration: string | null | undefined,
    episodeConfig?: EpisodeSanitizationConfig | null,
    seriesConfig?: SeriesSanitizationConfig | null
): Promise<{
    action: string;
    characterDescription: string;
    dialogue: string | null;
    narration: string | null;
}> {
    const [safeAction, safeCharDesc, safeDialogue, safeNarration] = await Promise.all([
        sanitizeGenerationText(action, episodeConfig, seriesConfig),
        sanitizeGenerationText(characterDescription, episodeConfig, seriesConfig),
        dialogue ? sanitizeGenerationText(dialogue, episodeConfig, seriesConfig) : Promise.resolve(null),
        narration ? sanitizeGenerationText(narration, episodeConfig, seriesConfig) : Promise.resolve(null)
    ]);

    return {
        action: safeAction || action,
        characterDescription: safeCharDesc || characterDescription,
        dialogue: safeDialogue || dialogue || null,
        narration: safeNarration || narration || null
    };
}

/**
 * Wrapper for image generation with audit logging and timing
 */
export async function generateImageWithAudit<T extends { prompt: string }>(
    generationFn: () => Promise<T>,
    options: {
        episodeId?: string;
        action: string;
        model: string;
        additionalMetadata?: Record<string, unknown>;
    }
): Promise<T> {
    const startTime = Date.now();
    const result = await generationFn();
    const durationMs = Date.now() - startTime;

    await logImageAudit(
        options.episodeId,
        options.action,
        result.prompt,
        "Image generated",
        {
            model: options.model,
            durationMs,
            ...options.additionalMetadata
        }
    );

    return result;
}

/**
 * Generate panel cinematic prompt from parameters
 */
export async function generatePanelCinematicPrompt(
    panelCinematicParams?: {
        timeOfDay?: string | null;
        focalLength?: string | null;
        depthOfField?: string | null;
    } | null
): Promise<string | null> {
    if (!panelCinematicParams) return null;

    // We can't import types/cinematic dynamically if we want to extract it clean,
    // but the original code did do await import. Let's keep it consistent.
    // However, I need to check where `getPanelCinematicPrompt` comes from.
    // It's fromtypes/cinematic.
    const { getPanelCinematicPrompt } = await import('@/types/cinematic');
    return getPanelCinematicPrompt({
        timeOfDay: (panelCinematicParams.timeOfDay ?? undefined) as Parameters<typeof getPanelCinematicPrompt>[0]['timeOfDay'],
        focalLength: (panelCinematicParams.focalLength ?? undefined) as Parameters<typeof getPanelCinematicPrompt>[0]['focalLength'],
        depthOfField: (panelCinematicParams.depthOfField ?? undefined) as Parameters<typeof getPanelCinematicPrompt>[0]['depthOfField']
    });
}
