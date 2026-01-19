import type { Episode, EpisodeVideoGenerationConfig } from '@/types/episode';

/**
 * Default value for single clip mode
 * When undefined, single clip mode is enabled by default
 */
export const DEFAULT_SINGLE_CLIP_MODE = true;

/**
 * Get the effective single clip mode value from episode configuration
 * Returns true if single clip mode is enabled (default behavior)
 * Returns false if explicitly disabled
 * 
 * @param config - Video generation configuration from episode
 * @returns true if single clip mode is active, false otherwise
 */
export function getSingleClipMode(
    config?: EpisodeVideoGenerationConfig | null
): boolean {
    return config?.singleClipMode ?? DEFAULT_SINGLE_CLIP_MODE;
}

/**
 * Get the effective single clip mode value from episode
 * Convenience function that extracts config from episode
 * 
 * @param episode - Episode object
 * @returns true if single clip mode is active, false otherwise
 */
export function getSingleClipModeFromEpisode(
    episode?: Episode | null
): boolean {
    return getSingleClipMode(episode?.videoGenerationConfig);
}

/**
 * Check if single clip mode is active
 * This is a more explicit check that handles undefined values
 * 
 * @param singleClipMode - The single clip mode value (may be undefined)
 * @returns true if single clip mode is active, false if explicitly disabled
 */
export function isSingleClipModeActive(
    singleClipMode?: boolean | null
): boolean {
    return singleClipMode !== false; // true if true or undefined
}
