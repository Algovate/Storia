import type { Episode, EpisodeVideoGenerationConfig } from '@/types/episode';

/**
 * Default generation engine.
 * When undefined, native generation is enabled by default.
 */
export const DEFAULT_GENERATION_ENGINE = "native" as const;
export type GenerationEngine = "native" | "stitched";

/**
 * Get the effective generation engine value from episode configuration.
 *
 * @param config - Video generation configuration from episode
 * @returns generation engine, defaults to native
 */
export function getGenerationEngine(
    config?: EpisodeVideoGenerationConfig | null
): GenerationEngine {
    return config?.generationEngine ?? DEFAULT_GENERATION_ENGINE;
}

/**
 * Get the effective generation engine from episode.
 *
 * @param episode - Episode object
 * @returns generation engine, defaults to native
 */
export function getGenerationEngineFromEpisode(
    episode?: Episode | null
): GenerationEngine {
    return getGenerationEngine(episode?.videoGenerationConfig);
}

/**
 * Check if current generation engine is native single-clip mode.
 *
 * @param generationEngine - generation engine value (may be undefined)
 * @returns true when using native engine, false for stitched
 */
export function isNativeGenerationEngine(
    generationEngine?: GenerationEngine | null
): boolean {
    return (generationEngine ?? DEFAULT_GENERATION_ENGINE) === "native";
}
