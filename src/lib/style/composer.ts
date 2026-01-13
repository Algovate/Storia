import {
    RepresentationType,
    getStylePreset,
    isActionComicStyle,
} from "@/lib/style/profiles";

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
    cameraLanguage?: string | null;  // Camera framing/angle guidance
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
export function composeStylePrompt(style: StyleContext): { positive: string; negative: string } {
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
            const { getStylePreset: getVideoPreset } = require('@/lib/video/stylePresets');
            const videoPreset = getVideoPreset(style.stylePreset);

            if (videoPreset) {
                // Add video preset fields as fallbacks if not already specified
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
        } catch (e) {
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
    if (style.colorPalette?.hex?.length) {
        const colorDesc = style.colorPalette.name
            ? `${style.colorPalette.name} color palette (${style.colorPalette.hex.join(", ")})`
            : `color palette: ${style.colorPalette.hex.join(", ")}`;
        positiveParts.push(colorDesc);
    }

    // Series/Episode baseline: lighting style
    if (style.lightingStyle) {
        positiveParts.push(style.lightingStyle);
    }

    // Series/Episode baseline: texture style
    if (style.textureStyle) {
        positiveParts.push(style.textureStyle);
    }

    // Series/Episode baseline: camera language (for framing/composition hints)
    if (style.cameraLanguage) {
        // Parse camera language for static image composition hints
        // e.g., "Handheld dynamic" -> "dynamic composition"
        const cameraHint = style.cameraLanguage.toLowerCase().includes('close')
            ? 'intimate framing, tight composition'
            : style.cameraLanguage.toLowerCase().includes('wide')
                ? 'wide framing, environmental context'
                : `composition style: ${style.cameraLanguage}`;
        positiveParts.push(cameraHint);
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
 */
export function getStyleContext(episode: {
    representationType: RepresentationType;
    stylePreset?: string | null;
    styleDetail?: string | null;
    globalNegativePrompt?: string | null;
    cameraLanguage?: string | null;
    toneGuideline?: string | null;
    series?: {
        colorPalette?: string | null;
        lightingStyle?: string | null;
        textureStyle?: string | null;
        cameraLanguage?: string | null;
        toneGuideline?: string | null;
        globalNegativePrompt?: string | null;
    } | null;
}): StyleContext {
    // Parse color palette from series if available
    let colorPalette: ColorPalette | null = null;
    if (episode.series?.colorPalette) {
        try {
            colorPalette = JSON.parse(episode.series.colorPalette) as ColorPalette;
        } catch {
            // Ignore parse errors
        }
    }

    return {
        representationType: episode.representationType,
        stylePreset: episode.stylePreset ?? null,
        styleDetail: episode.styleDetail ?? null,
        // Merge episode + series fields (Episode takes priority)
        globalNegativePrompt: episode.globalNegativePrompt ?? episode.series?.globalNegativePrompt ?? null,
        colorPalette,
        lightingStyle: episode.series?.lightingStyle ?? null,
        textureStyle: episode.series?.textureStyle ?? null,
        cameraLanguage: episode.cameraLanguage ?? episode.series?.cameraLanguage ?? null,
        toneGuideline: episode.toneGuideline ?? episode.series?.toneGuideline ?? null,
    };
}
