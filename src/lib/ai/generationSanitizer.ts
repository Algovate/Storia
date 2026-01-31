import { getAIConfig } from "@/lib/config/server";
import { sanitizeContent } from "./contentSanitizer";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";

type PromptConstraints = {
    positive?: string[] | null;
    negative?: string[] | null;
};

const REDACTED_PROMPT = "[REDACTED]";

export async function getSanitizationConfig(
    overrides?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    } | null
): Promise<{
    episodeConfig?: EpisodeSanitizationConfig | null;
    seriesConfig?: SeriesSanitizationConfig | null;
    enableLazySanitize: boolean;
    sanitizeEnabled: boolean;
}> {
    const aiConfig = getAIConfig();
    const sanitizationConfig = aiConfig.sanitization;
    const isSanitizationEnabled = sanitizationConfig?.enabled ?? true;

    // Note: enable_lazy_sanitize is not in the type definition yet, so we imply it or default it.
    // If it were added to AIConfig, we would access it here. For now, defaulting to false (strict mode).
    // Or if we want to support it via env var or similar:
    const enableLazySanitize = false;

    return {
        episodeConfig: overrides?.episode,
        seriesConfig: overrides?.series,
        enableLazySanitize,
        sanitizeEnabled: isSanitizationEnabled
    };
}

export async function sanitizeGenerationText(
    text?: string | null,
    episodeConfig?: EpisodeSanitizationConfig | null,
    seriesConfig?: SeriesSanitizationConfig | null
): Promise<string | null | undefined> {
    if (!text || !text.trim()) return text;
    try {
        return await sanitizeContent(text, episodeConfig, seriesConfig);
    } catch (error) {
        console.warn("[sanitizeGenerationText] Failed, using original text:", error);
        return text;
    }
}

export async function sanitizeGenerationTextArray(
    values?: string[] | null,
    episodeConfig?: EpisodeSanitizationConfig | null,
    seriesConfig?: SeriesSanitizationConfig | null
): Promise<string[] | null | undefined> {
    if (!values || values.length === 0) return values;
    const sanitized = await Promise.all(values.map((value) => sanitizeGenerationText(value, episodeConfig, seriesConfig)));
    return sanitized.filter((value): value is string => typeof value === "string");
}

export async function sanitizePromptConstraints(
    constraints?: PromptConstraints | null,
    episodeConfig?: EpisodeSanitizationConfig | null,
    seriesConfig?: SeriesSanitizationConfig | null
): Promise<PromptConstraints | null> {
    if (!constraints) return null;
    const [positive, negative] = await Promise.all([
        sanitizeGenerationTextArray(constraints.positive || undefined, episodeConfig, seriesConfig),
        sanitizeGenerationTextArray(constraints.negative || undefined, episodeConfig, seriesConfig),
    ]);
    return {
        ...constraints,
        positive: positive || undefined,
        negative: negative || undefined,
    };
}

export function redactPromptValue(value?: string | null): string | null {
    if (!value) return value ?? null;
    return REDACTED_PROMPT;
}

export function redactMetadataPrompt<T extends Record<string, unknown>>(metadata: T): T {
    if (!metadata || typeof metadata !== "object") return metadata;
    if (!Object.prototype.hasOwnProperty.call(metadata, "prompt")) return metadata;
    return { ...metadata, prompt: REDACTED_PROMPT };
}

export function redactShotSpecPrompts<T extends { inputs?: any }>(spec: T): T {
    if (!spec || typeof spec !== "object") return spec;
    if (!spec.inputs || typeof spec !== "object") return spec;
    const inputs = spec.inputs as Record<string, unknown>;
    const hasPositive = Object.prototype.hasOwnProperty.call(inputs, "positivePrompt");
    const hasNegative = Object.prototype.hasOwnProperty.call(inputs, "negativePrompt");
    if (!hasPositive && !hasNegative) return spec;
    return {
        ...spec,
        inputs: {
            ...inputs,
            ...(hasPositive ? { positivePrompt: REDACTED_PROMPT } : {}),
            ...(hasNegative ? { negativePrompt: REDACTED_PROMPT } : {}),
        },
    };
}
