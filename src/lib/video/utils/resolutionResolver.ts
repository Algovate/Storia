/**
 * Video Resolution Resolver
 * 
 * Resolves effective video resolution with inheritance and locking support:
 * - Episode level (highest priority)
 * - Series level (if not locked)
 * - Global config (fallback)
 * 
 * Also supports aspect ratio resolution with the same inheritance mechanism.
 */

import { getVideoConfig } from '@/lib/config/server';
import type { Episode, Series } from '@/types/episode';
import { BaselineService, type ProductionLocks } from '@/lib/episode/services/baselineService';

/**
 * Parse production locks from JSON string
 */
function parseProductionLocks(locksJson: string | null | undefined): ProductionLocks | null {
    if (!locksJson) return null;
    try {
        return typeof locksJson === 'string' ? JSON.parse(locksJson) : locksJson;
    } catch {
        return null;
    }
}

/**
 * Check if a field is locked in Series productionLocks
 */
function isFieldLocked(series: Series | null | undefined, field: 'videoResolution' | 'aspectRatio'): boolean {
    const locks = series?.productionLocks;
    const locksStr = typeof locks === 'string' ? locks : null;
    return BaselineService.isFieldLocked(parseProductionLocks(locksStr), field);
}

/**
 * Resolve a value with inheritance and locking support
 * Priority: Episode > Series (if not locked) > Fallback
 */
function resolveWithInheritance<T extends string | null | undefined>(
    episode: Episode | null | undefined,
    episodeField: (ep: Episode) => T,
    seriesField: (series: Series | null | undefined) => T,
    series: Series | null | undefined,
    fieldName: 'videoResolution' | 'aspectRatio',
    fallback: T
): T {
    if (!episode) {
        return fallback;
    }

    const resolvedSeries = series || episode.series;

    // Check if field is locked in Series
    const isLocked = isFieldLocked(resolvedSeries, fieldName);

    // If locked, use Series value (or fallback if Series doesn't have it)
    if (isLocked && resolvedSeries) {
        const seriesValue = seriesField(resolvedSeries);
        if (seriesValue) {
            return seriesValue;
        }
        return fallback;
    }

    // Priority: Episode > Series > Fallback
    const episodeValue = episodeField(episode);
    if (episodeValue) {
        return episodeValue;
    }

    const seriesValue = seriesField(resolvedSeries);
    if (seriesValue) {
        return seriesValue;
    }

    return fallback;
}

/**
 * Resolve effective video resolution with inheritance and locking
 * Priority: Episode > Series (if not locked) > Global Config
 */
export function resolveVideoResolution(
    episode: Episode | null | undefined
): string {
    const globalConfig = getVideoConfig();
    const defaultSize = globalConfig.generation?.default_size || '1280x720';

    const series = episode?.series;

    // Resolve resolution with inheritance
    const resolvedResolution = resolveWithInheritance(
        episode,
        (ep) => ep.videoResolution ?? null,
        (series) => series?.videoResolution ?? null,
        series,
        'videoResolution',
        null
    );

    if (resolvedResolution) {
        return resolvedResolution;
    }

    // Fallback: use aspect ratio to determine resolution
    const aspectRatio = resolveAspectRatio(episode, series);
    const sizeMap = globalConfig.generation?.size_map || {};
    return sizeMap[aspectRatio] || defaultSize;
}

/**
 * Resolve effective aspect ratio with inheritance and locking
 * Priority: Episode > Series (if not locked) > Global Config
 */
export function resolveAspectRatio(
    episode: Episode | null | undefined,
    series?: Series | null | undefined
): string {
    const globalConfig = getVideoConfig();
    const defaultAspectRatio = globalConfig.generation?.default_aspect_ratio || '16:9';

    const resolvedSeries = series || episode?.series;

    // Resolve aspect ratio with inheritance
    const resolvedAspectRatio = resolveWithInheritance(
        episode,
        (ep) => ep.aspectRatio ?? null,
        (series) => series?.aspectRatio ?? null,
        resolvedSeries,
        'aspectRatio',
        null
    );

    return resolvedAspectRatio || defaultAspectRatio;
}

/**
 * Get resolution size for a given aspect ratio from config
 */
export function getSizeForAspectRatio(aspectRatio: string): string {
    const config = getVideoConfig();
    const sizeMap = config.generation?.size_map || {};
    const defaultSize = config.generation?.default_size || '1280x720';
    return sizeMap[aspectRatio] || defaultSize;
}

/**
 * Get default video size from global config
 */
export function getDefaultVideoSize(): string {
    const config = getVideoConfig();
    return config.generation?.default_size || '1280x720';
}
