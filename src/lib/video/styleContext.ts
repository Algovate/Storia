/**
 * Video Style Context Resolver
 * 
 * Centralizes the logic for resolving effective style parameters by merging:
 * 1. Episode-specific settings (Highest Priority)
 * 2. Series-level defaults
 * 3. Episode-level Style Preset
 * 4. Series-level Style Preset (Lowest Priority)
 */

import { getStylePreset } from '@/lib/video/stylePresets';
import { getCinematicStylePrompt, type CinematicStyle } from '@/types/style';
import type { Episode } from '@/types/episode';
import { resolveStyleField, resolveStyleFieldSimple, normalizeStringValue } from '@/lib/style/fieldResolver';

export interface VideoStyleContext {
    colorContext: string | null;
    lightingContext: string | null;
    textureContext: string | null;
    cameraContext: string | null;
    globalTone: string | null;
    globalNegativePrompt: string | null;
    aspectRatio: string | null;
    styleDetail: string | null;
}

/**
 * Resolve the effective video style configuration from an episode and its series.
 */
export function resolveVideoStyleContext(episode: Episode): VideoStyleContext {
    // Expand presets to default configs
    // Episode preset takes priority over Series preset
    const episodePreset = getStylePreset(episode?.stylePreset);
    const seriesPreset = getStylePreset(episode?.series?.stylePreset);
    const seriesData = episode?.series;

    // Helper to resolve a field with preset fallbacks
    // Note: Type assertions are needed because Episode.colorPalette is `unknown` (JSON stored as string),
    // while other fields are `string | null`. The resolver handles normalization internally.
    const resolveWithPreset = (
        fieldName: keyof Pick<Episode, 'colorPalette' | 'lightingStyle' | 'textureStyle' | 'toneGuideline' | 'cinematicStyle'>
    ) => resolveStyleField(
        (episode?.[fieldName] as string | null | undefined),
        (seriesData?.[fieldName] as string | null | undefined),
        (episodePreset?.[fieldName] as string | null | undefined),
        (seriesPreset?.[fieldName] as string | null | undefined)
    );

    // Resolve style fields with preset fallbacks (Episode > Series > Episode Preset > Series Preset)
    const colorContext = resolveWithPreset('colorPalette');
    const lightingContext = resolveWithPreset('lightingStyle');
    const textureContext = resolveWithPreset('textureStyle');
    const globalTone = resolveWithPreset('toneGuideline');

    // Cinematic Style (Camera Language) - convert enum/key to prompt string
    const rawCinematicStyle = resolveWithPreset('cinematicStyle');
    const cameraContext = rawCinematicStyle
        ? getCinematicStylePrompt(rawCinematicStyle as CinematicStyle)
        : null;

    // Fields without preset fallbacks (Episode > Series)
    const globalNegativePrompt = resolveStyleFieldSimple(
        episode?.globalNegativePrompt,
        seriesData?.globalNegativePrompt
    );

    const styleDetail = resolveStyleFieldSimple(
        episode?.styleDetail,
        seriesData?.styleDetail
    );

    // Aspect Ratio - only from episode (normalize to string | null)
    const aspectRatio = normalizeStringValue(episode?.aspectRatio);

    return {
        colorContext,
        lightingContext,
        textureContext,
        cameraContext,
        globalTone,
        globalNegativePrompt,
        aspectRatio,
        styleDetail
    };
}
