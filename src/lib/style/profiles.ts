import { type CinematicStyle } from "@/types/style";

export const REPRESENTATION_TYPES = [
    { value: "comic", label: "漫画" },
    { value: "live_action", label: "真人" },
    { value: "anime", label: "动画" },
    { value: "illustration", label: "插画" },
    { value: "three_d", label: "3D" },
] as const;

export type RepresentationType = typeof REPRESENTATION_TYPES[number]["value"];

// Special preset identifiers
export const SPECIAL_PRESETS = {
    USE_REFERENCE: 'use_reference',
} as const;

export interface StylePreset {
    id: string;
    label: string;
    prompt: string;
    negativePrompt?: string;
    isSpecial?: boolean;
    // Video Cinematic Constraints mapped directly from legacy video presets
    colorPalette?: string;
    lightingStyle?: string;
    textureStyle?: string;
    cinematicStyle?: CinematicStyle; // Kept as CinematicStyle for alignment
    toneGuideline?: string;
}

export const COMIC_PRESETS: StylePreset[] = [
    {
        id: "black_white",
        label: "黑白漫画",
        prompt: "black and white inked line art, strong contrast",
        colorPalette: 'Monochrome, high contrast B&W, dramatic shadows',
        lightingStyle: 'Hard lighting, film noir shadows, dramatic contrast',
        textureStyle: 'Ink wash, halftone dots, gritty texture',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Dramatic, noir atmosphere, intense'
    },
    {
        id: "light_color",
        label: "轻彩漫画",
        prompt: "light color fills, soft shading, clean outlines",
        colorPalette: 'Pastel tones, soft watercolor palette',
        lightingStyle: 'Soft, diffused natural light',
        textureStyle: 'Watercolor texture, gentle linework',
        cinematicStyle: 'documentary',
        toneGuideline: 'Gentle, heartwarming, slice-of-life'
    },
    {
        id: "american_comic",
        label: "美漫风格",
        prompt: "bold outlines, vibrant colors, American comic aesthetics",
        colorPalette: 'Bold primary colors, pop art vibrancy',
        lightingStyle: 'High contrast, dramatic shadows, comic book inking',
        textureStyle: 'Ben-Day dots, bold ink lines, comic texture',
        cinematicStyle: 'music_video',
        toneGuideline: 'Action-packed, heroic, dynamic'
    },
    {
        id: "ink_wash",
        label: "水墨质感",
        prompt: "ink wash textures, brush strokes, paper grain",
        colorPalette: 'Traditional Chinese ink gradations, sepia tones',
        lightingStyle: 'Soft ambient light, misty atmosphere',
        textureStyle: 'Traditional Chinese ink wash, rice paper texture',
        cinematicStyle: 'documentary',
        toneGuideline: 'Contemplative, traditional, poetic'
    },
    {
        id: "action",
        label: "动作漫画",
        prompt: "dynamic composition, speed lines, impact emphasis",
        colorPalette: 'Saturated colors, high energy palette',
        lightingStyle: 'Dynamic lighting, motion blur, speed lines',
        textureStyle: 'Sharp inking, dynamic effects, action lines',
        cinematicStyle: 'music_video',
        toneGuideline: 'High-octane, explosive, intense action'
    },
    { id: SPECIAL_PRESETS.USE_REFERENCE, label: "📸 使用参考图", prompt: "", isSpecial: true },
];

export const LIVE_ACTION_PRESETS: StylePreset[] = [
    {
        id: "cinematic",
        label: "电影质感",
        prompt: "cinematic lighting, shallow depth of field, filmic grading",
        colorPalette: 'Naturalistic, realistic color grading',
        lightingStyle: 'Three-point lighting, professional cinematography',
        textureStyle: 'Film grain, subtle texture',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Realistic, grounded, cinematic'
    },
    {
        id: "documentary",
        label: "纪录片",
        prompt: "natural lighting, handheld realism, documentary tone",
        colorPalette: 'Natural light colors, unfiltered true-to-life grading',
        lightingStyle: 'Available lighting, practical lights, unpolished',
        textureStyle: 'Digital noise, handheld camera imperfections',
        cinematicStyle: 'documentary',
        toneGuideline: 'Raw, authentic, observational, real-world'
    },
    {
        id: "commercial",
        label: "广告质感",
        prompt: "clean studio lighting, polished commercial look",
        colorPalette: 'Highly saturated, aspirational crisp colors',
        lightingStyle: 'High-key studio lighting, soft glossy reflections',
        textureStyle: 'Immaculately clean, glossy finish',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Polished, premium, upbeat, commercial'
    },
    {
        id: "vintage_film",
        label: "复古胶片",
        prompt: "vintage film stock, subtle grain, warm tones",
        colorPalette: 'Warm nostalgic tones, faded kodak film colors',
        lightingStyle: 'Softer contrast, halation around highlights',
        textureStyle: 'Heavy film grain, subtle light leaks, analog warmth',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Nostalgic, retro, sentimental, vintage'
    },
    { id: SPECIAL_PRESETS.USE_REFERENCE, label: "📸 使用参考图", prompt: "", isSpecial: true },
];

export const ANIME_PRESETS: StylePreset[] = [
    {
        id: "shounen",
        label: "热血少年",
        prompt: "bold lines, energetic poses, high contrast cel shading",
        colorPalette: 'Vibrant anime colors, cel-shaded palette',
        lightingStyle: 'Anime-style lighting, dramatic backlighting',
        textureStyle: 'Cel-shaded, clean digital finish',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Dramatic, emotional, anime storytelling'
    },
    {
        id: "seinen",
        label: "青年向",
        prompt: "mature tone, subdued palette, detailed backgrounds",
        colorPalette: 'Muted anime colors, realistic palette',
        lightingStyle: 'Atmospheric lighting, moody shadows',
        textureStyle: 'Detailed line art, textured shading',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Mature, serious, complex storytelling'
    },
    {
        id: "retro_90s",
        label: "90年代复古",
        prompt: "retro 90s anime style, softer lines, classic cel look",
        colorPalette: 'Washed-out pastel anime tones, 90s OVA palette',
        lightingStyle: 'Flat ambient coloring, subtle cel-shading',
        textureStyle: 'VHS tape artifacting, traditional cel painting texture',
        cinematicStyle: 'documentary', // Less stylized camera movement in 90s TV anime
        toneGuideline: 'Nostalgic 90s anime, retro aesthetic, classic'
    },
    {
        id: "ghibli_like",
        label: "吉卜力感",
        prompt: "warm painterly backgrounds, gentle lighting, hand-drawn charm",
        colorPalette: 'Earthy greens, sky blues, warm natural palette',
        lightingStyle: 'Soft dappled sunlight, warm glowing light',
        textureStyle: 'Painterly gouache backgrounds, soft hand-drawn character lines',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Whimsical, heartwarming, nature-focused, magical realism'
    },
    { id: SPECIAL_PRESETS.USE_REFERENCE, label: "📸 使用参考图", prompt: "", isSpecial: true },
];

export const ILLUSTRATION_PRESETS: StylePreset[] = [
    {
        id: "watercolor",
        label: "水彩",
        prompt: "watercolor washes, soft edges, paper texture",
        colorPalette: 'Artistic palette, illustrated colors',
        lightingStyle: 'Painterly lighting, artistic interpretation',
        textureStyle: 'Brush strokes, illustrative texture',
        cinematicStyle: 'documentary',
        toneGuideline: 'Artistic, expressive, illustrated storytelling'
    },
    {
        id: "oil_paint",
        label: "油画",
        prompt: "oil paint texture, layered brush strokes, rich colors",
        colorPalette: 'Deep rich oils, chiaroscuro contrast',
        lightingStyle: 'Dramatic renaissance lighting, directional light',
        textureStyle: 'Thick impasto brush strokes, canvas texture',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Classic, majestic, highly textured, artistic'
    },
    {
        id: "gouache",
        label: "丙烯",
        prompt: "gouache paint, matte finish, bold color blocks",
        colorPalette: 'Opaque matte colors, vibrant graphic palette',
        lightingStyle: 'Even flat lighting, minimal deep shadows',
        textureStyle: 'Matte gouache texture, bold color blocking',
        cinematicStyle: 'documentary',
        toneGuideline: 'Graphic, bold, stylized illustration layout'
    },
    {
        id: "flat_vector",
        label: "扁平插画",
        prompt: "flat vector shapes, clean geometry, minimal shading",
        colorPalette: 'High-contrast modern pastel or neon vector colors',
        lightingStyle: 'Flat ambient lighting, no gradients',
        textureStyle: 'Crisp vector edges, clean digital geometry',
        cinematicStyle: 'music_video',
        toneGuideline: 'Modern, corporate or indie editorial, sleek'
    },
    { id: SPECIAL_PRESETS.USE_REFERENCE, label: "📸 使用参考图", prompt: "", isSpecial: true },
];

export const THREE_D_PRESETS: StylePreset[] = [
    {
        id: "realistic_cgi",
        label: "写实CG",
        prompt: "photorealistic CGI, realistic materials, ray-traced lighting",
        colorPalette: 'CG render colors, digital palette',
        lightingStyle: 'Volumetric CG lighting, rendered quality',
        textureStyle: 'High-res textures, 3D render quality',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Modern, digital, next-gen visuals'
    },
    {
        id: "pixar_like",
        label: "动画电影",
        prompt: "stylized 3D, soft global illumination, friendly proportions",
        colorPalette: 'Warm inviting animated movie colors, highly saturated',
        lightingStyle: 'Soft global illumination, bright rim lights',
        textureStyle: 'Subsurface scattering on skin, soft stylized materials',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Family-friendly, engaging, expressive animation'
    },
    {
        id: "low_poly",
        label: "低多边形",
        prompt: "low poly geometry, simple shading, faceted surfaces",
        colorPalette: 'Vibrant blocky colors, limited polygon palette',
        lightingStyle: 'Sharp simple lighting, hard polygon shadows',
        textureStyle: 'Faceted geometry, absence of smooth curves',
        cinematicStyle: 'vlog',
        toneGuideline: 'Retro gaming, indie geometry, stylized low-fi 3D'
    },
    {
        id: "toy_plastic",
        label: "玩具质感",
        prompt: "plastic toy materials, glossy surfaces, playful lighting",
        colorPalette: 'Primary toy colors, shiny candy palette',
        lightingStyle: 'Studio flash lighting, strong specular highlights',
        textureStyle: 'Glossy plastic vinyl texture, tactile figure quality',
        cinematicStyle: 'surveillance', // Kept within standard types
        toneGuideline: 'Playful, miniature scale, stop-motion plastic feel'
    },
    { id: SPECIAL_PRESETS.USE_REFERENCE, label: "📸 使用参考图", prompt: "", isSpecial: true },
];

export const STYLE_PRESET_CATALOG: Record<RepresentationType, StylePreset[]> = {
    comic: COMIC_PRESETS,
    live_action: LIVE_ACTION_PRESETS,
    anime: ANIME_PRESETS,
    illustration: ILLUSTRATION_PRESETS,
    three_d: THREE_D_PRESETS,
};

export function getStylePreset(
    representationType: RepresentationType | null | undefined, // Made optional for pure ID lookup
    stylePresetId?: string | null
): StylePreset | null {
    if (!stylePresetId) return null;

    if (representationType && STYLE_PRESET_CATALOG[representationType]) {
        return STYLE_PRESET_CATALOG[representationType].find((preset) => preset.id === stylePresetId) || null;
    }

    // Fallback: If representationType isn't provided, search through all to find matching ID
    for (const type of Object.values(REPRESENTATION_TYPES)) {
        const found = STYLE_PRESET_CATALOG[type.value].find((preset) => preset.id === stylePresetId);
        if (found) return found;
    }

    return null;
}

export function isActionComicStyle(
    representationType: RepresentationType,
    stylePresetId?: string | null
): boolean {
    return representationType === "comic" && stylePresetId === "action";
}

export function getRepresentationTypeLabel(value: RepresentationType): string {
    return REPRESENTATION_TYPES.find((type) => type.value === value)?.label || value;
}
