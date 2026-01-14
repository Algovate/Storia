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

    // Helper to resolve a specific field with the 4-way priority fallback
    const resolveField = (
        episodeValue: string | null | undefined,
        seriesValue: string | null | undefined,
        episodePresetValue: string | null | undefined,
        seriesPresetValue: string | null | undefined
    ): string | null => {
        return (episodeValue && typeof episodeValue === 'string' ? episodeValue : null)
            || (seriesValue && typeof seriesValue === 'string' ? seriesValue : null)
            || episodePresetValue
            || seriesPresetValue
            || null;
    };

    // 1. Color Palette
    const episodeColor = typeof episode?.colorPalette === 'string' ? episode.colorPalette : null;
    const seriesColor = typeof seriesData?.colorPalette === 'string' ? seriesData.colorPalette : null;

    const colorContext = resolveField(
        episodeColor,
        seriesColor,
        episodePreset?.colorPalette,
        seriesPreset?.colorPalette
    );

    // 2. Lighting Style
    const lightingContext = resolveField(
        episode?.lightingStyle,
        seriesData?.lightingStyle,
        episodePreset?.lightingStyle,
        seriesPreset?.lightingStyle
    );

    // 3. Texture Style
    const textureContext = resolveField(
        episode?.textureStyle,
        seriesData?.textureStyle,
        episodePreset?.textureStyle,
        seriesPreset?.textureStyle
    );

    // 4. Global Tone / Mood
    const globalTone = resolveField(
        episode?.toneGuideline,
        seriesData?.toneGuideline,
        episodePreset?.toneGuideline,
        seriesPreset?.toneGuideline
    );

    // 5. Cinematic Style (Camera Language)
    // This is slightly complex because we need to convert the enum/key to a prompt string
    const rawCinematicStyle = resolveField(
        episode?.cinematicStyle,
        seriesData?.cinematicStyle,
        episodePreset?.cinematicStyle,
        seriesPreset?.cinematicStyle
    );
    const cameraContext = rawCinematicStyle
        ? getCinematicStylePrompt(rawCinematicStyle as CinematicStyle)
        : null;

    // 6. Global Negative Prompt
    // Priority: Episode > Series (Presets usually usually don't have global negatives for video, but if they did...)
    const globalNegativePrompt = (episode?.globalNegativePrompt)
        || (seriesData?.globalNegativePrompt)
        || null;

    // 7. Aspect Ratio
    // Only Episode has explicit aspect ratio at runtime usually
    const aspectRatio = episode?.aspectRatio || null;

    // 8. Style Detail
    // Priority: Episode > Series
    const styleDetail = episode?.styleDetail || seriesData?.styleDetail || null;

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
