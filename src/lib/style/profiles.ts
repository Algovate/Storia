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
        id: "cyberpunk_comic",
        label: "赛博朋克",
        prompt: "cyberpunk aesthetic, high contrast neon, gritty sci-fi city",
        colorPalette: 'Neon pink, cyan, dark metallic, high contrast',
        lightingStyle: 'Neon lights, harsh directional lighting, deep shadows',
        textureStyle: 'Gritty tech details, digital artifacts',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Dystopian, futuristic, high-tech low-life, intense'
    },
    {
        id: "moebius_style",
        label: "墨比斯风格",
        prompt: "Moebius comic style, clean delicate linework, surreal sci-fi fantasy",
        colorPalette: 'Surreal pastel tones, flat expansive colors, desert hues',
        lightingStyle: 'Flat, bright, otherworldly daylight',
        textureStyle: 'Clean ink lines, intricate vast landscapes, stippling',
        cinematicStyle: 'documentary',
        toneGuideline: 'Surreal, expansive, imaginative, cosmic'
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
        id: "neo_noir",
        label: "新黑色电影",
        prompt: "neo-noir aesthetic, high contrast chiaroscuro, stylized realism",
        colorPalette: 'Deep blacks, stark shadows, muted colors with isolated vibrant pops',
        lightingStyle: 'Harsh directional light, strong silhouettes, practical light sources',
        textureStyle: 'Slightly gritty, sharp focus',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Moody, mysterious, tense, stylized thriller'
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
    {
        id: "cinematic_polaroid",
        label: "胶片宝丽来",
        prompt: "Polaroid photography style, soft focus, vignette, intimate atmosphere",
        colorPalette: 'Washed out, warm vintage tints, imperfect color science',
        lightingStyle: 'Soft flash or hazy natural light',
        textureStyle: 'Polaroid border frame (optional via prompt), instant film artifacts',
        cinematicStyle: 'documentary',
        toneGuideline: 'Intimate, nostalgic, unpolished, personal memory'
    },
    {
        id: "fpv_drone",
        label: "穿越机视角",
        prompt: "FPV drone flight view, fast-paced motion, dynamic extreme angles, motion blur",
        colorPalette: 'Vibrant, high contrast outdoor colors',
        lightingStyle: 'Dynamic natural lighting, shifting sunbeams',
        textureStyle: 'Sharp subject focus, heavy motion blur on frame edges',
        cinematicStyle: 'music_video',
        toneGuideline: 'High-energy, immersive, fast-paced, adrenaline'
    },
    {
        id: "macro_cinematic",
        label: "微距电影感",
        prompt: "extreme macro photography, ultra-close up, microscopic details, extremely shallow depth of field",
        colorPalette: 'Rich, saturated, contrasting colors',
        lightingStyle: 'Studio macro lighting, bright rim lights, dark background',
        textureStyle: 'Hyper-detailed textures, visible microscopic dust/fibers',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Intimate, scientific, mesmerizing, highly detailed'
    },
    {
        id: "high_speed_camera",
        label: "高速摄影",
        prompt: "high-speed camera, extreme slow motion, 1000fps frozen action, physics simulation",
        colorPalette: 'High contrast, dramatic crisp colors',
        lightingStyle: 'Intense studio strobe lighting, hard directional light',
        textureStyle: 'Ultra-sharp frozen particles, fluid droplets',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Epic, analytical, dramatic frozen moment, impactful'
    },
    { id: SPECIAL_PRESETS.USE_REFERENCE, label: "📸 使用参考图", prompt: "", isSpecial: true },
];

export const ANIME_PRESETS: StylePreset[] = [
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
        id: "city_pop_retro",
        label: "80s 城市复古",
        prompt: "80s anime city pop aesthetic, soft neon, vintage OVA look",
        colorPalette: 'Pastel sunsets, soft pinks, blues, and purples, faded neon',
        lightingStyle: 'Soft rim lights, warm twilight glow',
        textureStyle: 'Vintage cel animation smoothness, slight grain',
        cinematicStyle: 'music_video',
        toneGuideline: 'Nostalgic, chill, aesthetic, urban romance'
    },
    {
        id: "shinkai_style",
        label: "新海诚风",
        prompt: "hyper-detailed breathtaking anime skies, emotional lighting, lens flare",
        colorPalette: 'Vibrant, hyper-saturated beautiful skies, rich sunset hues',
        lightingStyle: 'God rays, dramatic sunlight, excessive beautiful lens flares',
        textureStyle: 'Immaculately detailed painted backgrounds, crisp character art',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Emotional, breathtaking, romantic, majestic scenery'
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
    {
        id: "dark_anime",
        label: "暗黑悬疑",
        prompt: "2D cel-shaded dark anime, hard shadows, muted palette",
        colorPalette: 'Muted blue-gray-green colors, low saturation',
        lightingStyle: 'Cold fluorescent overhead light, hard dramatic shadows',
        textureStyle: 'Cel-shaded, gritty atmosphere',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Dark, tense, serious, thriller atmosphere'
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
        id: "ukiyo_e",
        label: "浮世绘",
        prompt: "Japanese Ukiyo-e woodblock print style, flat colors, distinct clean linework",
        colorPalette: 'Traditional indigo, vermilion, faded paper tones',
        lightingStyle: 'Flat graphic lighting, no realistic shading',
        textureStyle: 'Woodblock stamp texture, aged paper grain',
        cinematicStyle: 'documentary',
        toneGuideline: 'Traditional Japanese, stylized, historical, graphic'
    },
    {
        id: "gothic_fantasy",
        label: "哥特奇幻",
        prompt: "Dark Gothic fantasy illustration, intricate details, moody atmosphere",
        colorPalette: 'Deep purples, blacks, dramatic crimson, melancholic tones',
        lightingStyle: 'Moonlight, eerie glowing accents, deep shadows',
        textureStyle: 'Intricate ornate filigree, textured canvas',
        cinematicStyle: 'cinematic',
        toneGuideline: 'Dark romance, elaborate, mysterious, baroque'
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
        id: "toy_plastic",
        label: "玩具质感",
        prompt: "plastic toy materials, glossy surfaces, playful lighting",
        colorPalette: 'Primary toy colors, shiny candy palette',
        lightingStyle: 'Studio flash lighting, strong specular highlights',
        textureStyle: 'Glossy plastic vinyl texture, tactile figure quality',
        cinematicStyle: 'surveillance', // Kept within standard types
        toneGuideline: 'Playful, miniature scale, stop-motion plastic feel'
    },
    {
        id: "claymation",
        label: "黏土定格",
        prompt: "Claymation style, stop-motion animation, tactile thumbprints, imperfect modeling",
        colorPalette: 'Earthy clay tones, vibrant playful colors',
        lightingStyle: 'Studio miniature lighting, slight flicker',
        textureStyle: 'Tactile clay, fingerprints, slight dust, stop-motion charm',
        cinematicStyle: 'documentary',
        toneGuideline: 'Charming, handmade, quirky, delightfully imperfect'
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
