import {
    type RepresentationType,
    getStylePreset,
    isActionComicStyle,
} from "@/lib/style/profiles";
import { type CinematicStyle, getCinematicStylePrompt } from "@/types/style";
import { resolveStyleFieldSimple } from "@/lib/style/fieldResolver";
import type { EpisodeStyleInput } from "@/lib/style/types";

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
}

const BASE_STYLE: Record<RepresentationType, { positive: string; negative: string }> = {
    comic: {
        positive: "comic panel illustration, inked line art, clear outlines, stylized shading",
        negative: "photorealistic, live action, film grain, CGI, 3D render",
    },
    live_action: {
        positive: "photorealistic live-action frame, real camera optics, natural skin texture",
        negative: "illustration, line art, anime, comic panel, cel shading",
    },
    anime: {
        positive: "anime frame, cel shading, clean outlines, expressive features",
        negative: "photorealistic, live action, film grain, oil paint textures",
    },
    illustration: {
        positive: "illustrated artwork, stylized rendering, artistic composition",
        negative: "photorealistic, live action, CGI, film frame",
    },
    three_d: {
        positive: "3D rendered scene, realistic materials, volumetric lighting",
        negative: "hand-drawn, 2D illustration, inked line art, watercolor",
    },
};

/**
 * Compose style prompt by merging base style, preset, episode detail, and series baseline.
 * Now includes colorPalette, lightingStyle, textureStyle, and globalNegativePrompt from series.
 */
export async function composeStylePrompt(style: StyleContext): Promise<{ positive: string; negative: string }> {
    const base = BASE_STYLE[style.representationType];
    const preset = getStylePreset(style.representationType, style.stylePreset);
    const positiveParts = [base.positive];
    const negativeParts = [base.negative];

    // Preset style (existing image presets)
    if (preset?.prompt) positiveParts.push(preset.prompt);
    if (preset?.negativePrompt) negativeParts.push(preset.negativePrompt);

    // NEW: Try to expand stylePreset using video preset system (for unified preset support)
    // This allows using presets like "monochrome", "anime", etc. across both image and video
    if (style.stylePreset) {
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

/**
 * Build StyleContext from a episode object.
 * Optionally include series baseline fields.
 * 
 * Note: This function only resolves Episode > Series priority (no preset fallbacks).
 * For video generation with preset support, use resolveVideoStyleContext instead.
 */
export function getStyleContext(episode: EpisodeStyleInput): StyleContext {
    const series = episode.series;
    
    // Helper to resolve a field with Episode > Series priority
    const resolve = (fieldName: keyof Pick<EpisodeStyleInput, 'globalNegativePrompt' | 'lightingStyle' | 'textureStyle' | 'cinematicStyle' | 'toneGuideline' | 'colorPalette'>) =>
        resolveStyleFieldSimple(episode[fieldName], series?.[fieldName]);

    // Resolve all style fields with Episode > Series priority
    const globalNegativePrompt = resolve('globalNegativePrompt');
    const lightingStyle = resolve('lightingStyle');
    const textureStyle = resolve('textureStyle');
    const cinematicStyle = resolve('cinematicStyle');
    const toneGuideline = resolve('toneGuideline');

    // Parse color palette (Episode takes priority over Series)
    const colorPalette = parseColorPalette(resolve('colorPalette'));

    return {
        representationType: episode.representationType,
        stylePreset: episode.stylePreset ?? null,
        styleDetail: episode.styleDetail ?? null,
        // Merge episode + series fields (Episode takes priority)
        // Note: Image generation doesn't use preset fallbacks here, they're handled in composeStylePrompt
        globalNegativePrompt,
        colorPalette,
        lightingStyle,
        textureStyle,
        cinematicStyle: cinematicStyle as CinematicStyle | null,
        toneGuideline,
    };
}
