/**
 * Shared Style Field Resolver
 * 
 * Provides unified logic for resolving style fields with consistent priority:
 * 1. Episode-specific settings (Highest Priority)
 * 2. Series-level defaults
 * 3. Episode-level Style Preset
 * 4. Series-level Style Preset (Lowest Priority)
 */

/**
 * Normalize a value to string or null
 * Handles type checking for style field values
 * @param value - Value to normalize
 * @returns Normalized string value or null
 */
export function normalizeStringValue(value: unknown): string | null {
    return (value && typeof value === 'string' && value.trim().length > 0) ? value : null;
}

/**
 * Resolve a style field with 4-way priority fallback
 * @param episodeValue - Value from episode
 * @param seriesValue - Value from series
 * @param episodePresetValue - Value from episode preset
 * @param seriesPresetValue - Value from series preset
 * @returns Resolved value or null
 */
export function resolveStyleField(
    episodeValue: string | null | undefined,
    seriesValue: string | null | undefined,
    episodePresetValue: string | null | undefined,
    seriesPresetValue: string | null | undefined
): string | null {
    return normalizeStringValue(episodeValue)
        || normalizeStringValue(seriesValue)
        || episodePresetValue
        || seriesPresetValue
        || null;
}

/**
 * Resolve a style field with 2-way priority (Episode > Series)
 * Used for fields that don't have preset fallbacks
 */
export function resolveStyleFieldSimple(
    episodeValue: string | null | undefined,
    seriesValue: string | null | undefined
): string | null {
    return normalizeStringValue(episodeValue)
        || normalizeStringValue(seriesValue)
        || null;
}
