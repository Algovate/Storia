import {
    RepresentationType,
    getStylePreset,
    isActionComicStyle,
} from "@/lib/styleProfiles";

export interface StyleContext {
    representationType: RepresentationType;
    stylePreset?: string | null;
    styleDetail?: string | null;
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

export function composeStylePrompt(style: StyleContext): { positive: string; negative: string } {
    const base = BASE_STYLE[style.representationType];
    const preset = getStylePreset(style.representationType, style.stylePreset);
    const positiveParts = [base.positive];
    const negativeParts = [base.negative];

    if (preset?.prompt) positiveParts.push(preset.prompt);
    if (preset?.negativePrompt) negativeParts.push(preset.negativePrompt);
    if (style.styleDetail) positiveParts.push(style.styleDetail);

    return {
        positive: positiveParts.join(", "),
        negative: negativeParts.join(", "),
    };
}

export function shouldAnalyzeAction(style: StyleContext): boolean {
    return isActionComicStyle(style.representationType, style.stylePreset);
}

export function getStyleContext(project: {
    representationType: RepresentationType;
    stylePreset?: string | null;
    styleDetail?: string | null;
}): StyleContext {
    return {
        representationType: project.representationType,
        stylePreset: project.stylePreset ?? null,
        styleDetail: project.styleDetail ?? null,
    };
}
