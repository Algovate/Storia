import {
    type RepresentationType,
    getStylePreset,
    isActionComicStyle,
    SPECIAL_PRESETS,
} from "@/lib/style/profiles";
import { type CinematicStyle, getCinematicStylePrompt, type StyleLocks } from "@/types/style";
import { resolveStyleFieldSimple } from "@/lib/style/fieldResolver";
import type { EpisodeStyleInput } from "@/lib/style/types";
import { parseStyleLocks } from "./styleLocks";

/**
 * Parse color palette from JSON string
 * Returns null if parsing fails or value is invalid
 */
function parseColorPalette(colorPaletteSource: string | null): ColorPalette | null {
    if (!colorPaletteSource) return null;
    try {
        return JSON.parse(colorPaletteSource) as ColorPalette;
    } catch {
        // Ignore parse errors
        return null;
    }
}

/**
 * Format color palette as a descriptive string for prompts
 */
function formatColorPalette(palette: ColorPalette | null | undefined): string | null {
    if (!palette?.hex?.length) return null;

    return palette.name
        ? `${palette.name} color palette (${palette.hex.join(", ")})`
        : `color palette: ${palette.hex.join(", ")}`;
}

// Color palette structure from series baseline
export interface ColorPalette {
    name?: string;
    hex?: string[];
}

export interface StyleContext {
    representationType: RepresentationType;
    stylePreset?: string | null;
    styleDetail?: string | null;
    // Series baseline fields (full styleConfig parity)
    globalNegativePrompt?: string | null;
    colorPalette?: ColorPalette | null;
    lightingStyle?: string | null;
    textureStyle?: string | null;
    cinematicStyle?: CinematicStyle;  // Renamed from cameraLanguage
    toneGuideline?: string | null;   // Overall mood/atmosphere
    // Style locks information (for UI display and enforcement)
    styleLocks?: StyleLocks;
}



/**
 * Compose style prompt by merging base style, preset, episode detail, and series baseline.
 * Now includes colorPalette, lightingStyle, textureStyle, and globalNegativePrompt from series.
 */
export async function composeStylePrompt(style: StyleContext): Promise<{ positive: string; negative: string }> {
    // Dynamically import server-side config to avoid bundling Node.js modules in client code
    // Import directly from loader.ts (not server.ts) to avoid server.ts's top-level imports
    // This ensures Node.js modules (fs, path) are only loaded when this function is actually called
    const loaderModule = await import("@/lib/config/loader");
    const baseStyles = loaderModule.getAIConfig().image_generation.base_styles;
    const base = baseStyles[style.representationType] || baseStyles['illustration']; // Fallback to illustration

    // Skip preset if it's the special 'use_reference' preset (handled via reference images)
    const preset = (style.stylePreset && style.stylePreset !== SPECIAL_PRESETS.USE_REFERENCE)
        ? getStylePreset(style.representationType, style.stylePreset)
        : null;

    const positiveParts = [base.positive];
    const negativeParts = [base.negative];

    // Preset style (existing image presets)
    if (preset?.prompt) positiveParts.push(preset.prompt);
    if (preset?.negativePrompt) negativeParts.push(preset.negativePrompt);

    // NEW: Try to expand stylePreset using video preset system (for unified preset support)
    // This allows using presets like "monochrome", "anime", etc. across both image and video
    if (style.stylePreset && style.stylePreset !== SPECIAL_PRESETS.USE_REFERENCE) {
        try {
            // Dynamically import video presets (avoid circular dependency)
            const { getStylePreset: getVideoPreset } = await import('@/lib/video/stylePresets');
            const videoPreset = getVideoPreset(style.stylePreset);

            if (videoPreset) {
                // Add video preset fields as fallbacks if not already specified
                // Note: colorPalette has different types (string in preset vs ColorPalette in style)
                if (videoPreset.colorPalette && !style.colorPalette) {
                    positiveParts.push(videoPreset.colorPalette);
                }
                if (videoPreset.lightingStyle && !style.lightingStyle) {
                    positiveParts.push(videoPreset.lightingStyle);
                }
                if (videoPreset.textureStyle && !style.textureStyle) {
                    positiveParts.push(videoPreset.textureStyle);
                }
                if (videoPreset.toneGuideline && !style.toneGuideline) {
                    positiveParts.push(videoPreset.toneGuideline);
                }
                // Note: cameraLanguage is less relevant for static images, but we could include framing hints
            }
        } catch {
            // Silently fail if video presets not available (e.g., during migration)
        }
    }

    // Episode-level style detail
    if (style.styleDetail) positiveParts.push(style.styleDetail);

    // Series/Episode baseline: tone (add early for mood setting)
    if (style.toneGuideline) {
        positiveParts.splice(1, 0, style.toneGuideline); // Insert after base style
    }

    // Series/Episode baseline: color palette
    const colorPaletteDesc = formatColorPalette(style.colorPalette);
    if (colorPaletteDesc) {
        positiveParts.push(colorPaletteDesc);
    }

    // Series/Episode baseline: lighting style
    if (style.lightingStyle) {
        positiveParts.push(style.lightingStyle);
    }

    // Series/Episode baseline: texture style
    if (style.textureStyle) {
        positiveParts.push(style.textureStyle);
    }

    // Series/Episode baseline: cinematic style (abstract shooting style)
    if (style.cinematicStyle) {
        const stylePrompt = getCinematicStylePrompt(style.cinematicStyle);
        if (stylePrompt) {
            positiveParts.push(stylePrompt);
        }
    }

    // Series/Episode baseline: global negative prompt
    if (style.globalNegativePrompt) {
        negativeParts.push(style.globalNegativePrompt);
    }

    return {
        positive: positiveParts.join(", "),
        negative: negativeParts.join(", "),
    };
}

export function shouldAnalyzeAction(style: StyleContext): boolean {
    return isActionComicStyle(style.representationType, style.stylePreset);
}

// Re-export parseStyleLocks for backward compatibility
// New code should import directly from @/lib/style/styleLocks
export { parseStyleLocks } from "./styleLocks";

/**
 * Build StyleContext from a episode object.
 * Optionally include series baseline fields.
 * 
 * Note: This function resolves Episode > Series priority, but respects style locks.
 * Locked fields are forced to use series values.
 * For video generation with preset support, use resolveVideoStyleContext instead.
 */
export function getStyleContext(episode: EpisodeStyleInput): StyleContext {
    const series = episode.series;
    const styleLocks = parseStyleLocks(series?.styleLocks);

    // Helper to resolve a field with lock check
    // If field is locked, force use series value; otherwise Episode > Series priority
    const resolveWithLock = (
        fieldName: keyof Pick<EpisodeStyleInput, 'globalNegativePrompt' | 'lightingStyle' | 'textureStyle' | 'cinematicStyle' | 'toneGuideline' | 'colorPalette'>
    ) => {
        // If field is locked, force use series value
        if (styleLocks?.lockedFields?.includes(fieldName)) {
            return series?.[fieldName] ?? null;
        }
        // Otherwise, normal priority: Episode > Series
        return resolveStyleFieldSimple(episode[fieldName], series?.[fieldName]);
    };

    // Resolve all style fields (considering locks)
    const globalNegativePrompt = resolveWithLock('globalNegativePrompt');
    const lightingStyle = resolveWithLock('lightingStyle');
    const textureStyle = resolveWithLock('textureStyle');
    const cinematicStyle = resolveWithLock('cinematicStyle');
    const toneGuideline = resolveWithLock('toneGuideline');

    // Parse color palette (Episode takes priority over Series, unless locked)
    const colorPalette = parseColorPalette(resolveWithLock('colorPalette'));

    // Resolve stylePreset and styleDetail (not in locked fields list, but check allowEpisodeOverride)
    const allowOverride = styleLocks?.allowEpisodeOverride !== false; // Default true
    const stylePreset = allowOverride
        ? (episode.stylePreset ?? series?.stylePreset ?? null)
        : (series?.stylePreset ?? null);
    const styleDetail = allowOverride
        ? (episode.styleDetail ?? series?.styleDetail ?? null)
        : (series?.styleDetail ?? null);

    return {
        representationType: episode.representationType,
        stylePreset,
        styleDetail,
        // Merge episode + series fields (respecting locks)
        // Note: Image generation doesn't use preset fallbacks here, they're handled in composeStylePrompt
        globalNegativePrompt,
        colorPalette,
        lightingStyle,
        textureStyle,
        cinematicStyle: cinematicStyle as CinematicStyle | null,
        toneGuideline,
        styleLocks: styleLocks || undefined, // Include locks info for UI display (convert null to undefined)
    };
}
