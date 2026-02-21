/**
 * Video Style Context Resolver
 * 
 * Centralizes the logic for resolving effective style parameters by merging:
 * 1. Episode-specific settings (Highest Priority)
 * 2. Series-level defaults
 * 3. Episode-level Style Preset
 * 4. Series-level Style Preset (Lowest Priority)
 */

import { getStylePreset } from '@/lib/style/profiles';
import { getCinematicStylePrompt, type CinematicStyle } from '@/types/style';
import type { Episode } from '@/types/episode';
import { resolveStyleField, resolveStyleFieldSimple, normalizeStringValue } from '@/lib/style/fieldResolver';
import { parseStyleLocks } from '@/lib/style/styleLocks';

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
 * Respects style locks: locked fields are forced to use series values.
 */
export function resolveVideoStyleContext(episode: Episode): VideoStyleContext {
    // Expand presets to default configs
    // Episode preset takes priority over Series preset
    const episodePreset = getStylePreset(episode?.representationType, episode?.stylePreset);
    const seriesPreset = getStylePreset(episode?.series?.representationType, episode?.series?.stylePreset);
    const seriesData = episode?.series;
    const styleLocks = parseStyleLocks(seriesData?.styleLocks);

    // Helper to resolve a field with preset fallbacks and lock check
    // If field is locked, force use series value; otherwise Episode > Series > Presets
    const resolveWithPresetAndLock = (
        fieldName: keyof Pick<Episode, 'colorPalette' | 'lightingStyle' | 'textureStyle' | 'toneGuideline' | 'cinematicStyle'>
    ) => {
        // If field is locked, force use series value (with preset fallback)
        if (styleLocks?.lockedFields?.includes(fieldName)) {
            return resolveStyleField(
                null, // Episode value ignored when locked
                (seriesData?.[fieldName] as string | null | undefined),
                null, // Episode preset ignored when locked
                (seriesPreset?.[fieldName] as string | null | undefined)
            );
        }
        // Otherwise, normal priority: Episode > Series > Episode Preset > Series Preset
        return resolveStyleField(
            (episode?.[fieldName] as string | null | undefined),
            (seriesData?.[fieldName] as string | null | undefined),
            (episodePreset?.[fieldName] as string | null | undefined),
            (seriesPreset?.[fieldName] as string | null | undefined)
        );
    };

    // Resolve style fields with preset fallbacks and lock check
    const colorContext = resolveWithPresetAndLock('colorPalette');
    const lightingContext = resolveWithPresetAndLock('lightingStyle');
    const textureContext = resolveWithPresetAndLock('textureStyle');
    const globalTone = resolveWithPresetAndLock('toneGuideline');

    // Cinematic Style (Camera Language) - convert enum/key to prompt string
    const rawCinematicStyle = resolveWithPresetAndLock('cinematicStyle');
    const cameraContext = rawCinematicStyle
        ? getCinematicStylePrompt(rawCinematicStyle as CinematicStyle)
        : null;

    // Fields without preset fallbacks (Episode > Series, but respect locks)
    const globalNegativePrompt = styleLocks?.lockedFields?.includes('globalNegativePrompt')
        ? (seriesData?.globalNegativePrompt ?? null)
        : resolveStyleFieldSimple(
            episode?.globalNegativePrompt,
            seriesData?.globalNegativePrompt
        );

    const allowOverride = styleLocks?.allowEpisodeOverride !== false; // Default true
    const styleDetail = styleLocks?.lockedFields?.includes('styleDetail')
        ? (seriesData?.styleDetail ?? null)
        : (allowOverride
            ? resolveStyleFieldSimple(episode?.styleDetail, seriesData?.styleDetail)
            : (seriesData?.styleDetail ?? null));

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
