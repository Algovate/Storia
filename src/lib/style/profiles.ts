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
}

export const STYLE_PRESET_CATALOG: Record<RepresentationType, StylePreset[]> = {
    comic: [
        { id: "black_white", label: "黑白漫画", prompt: "black and white inked line art, strong contrast" },
        { id: "light_color", label: "轻彩漫画", prompt: "light color fills, soft shading, clean outlines" },
        { id: "american_comic", label: "美漫风格", prompt: "bold outlines, vibrant colors, American comic aesthetics" },
        { id: "ink_wash", label: "水墨质感", prompt: "ink wash textures, brush strokes, paper grain" },
        { id: "action", label: "动作漫画", prompt: "dynamic composition, speed lines, impact emphasis" },
        { id: SPECIAL_PRESETS.USE_REFERENCE, label: "📸 使用参考图", prompt: "", isSpecial: true },
    ],
    live_action: [
        { id: "cinematic", label: "电影质感", prompt: "cinematic lighting, shallow depth of field, filmic grading" },
        { id: "documentary", label: "纪录片", prompt: "natural lighting, handheld realism, documentary tone" },
        { id: "commercial", label: "广告质感", prompt: "clean studio lighting, polished commercial look" },
        { id: "vintage_film", label: "复古胶片", prompt: "vintage film stock, subtle grain, warm tones" },
        { id: SPECIAL_PRESETS.USE_REFERENCE, label: "📸 使用参考图", prompt: "", isSpecial: true },
    ],
    anime: [
        { id: "shounen", label: "热血少年", prompt: "bold lines, energetic poses, high contrast cel shading" },
        { id: "seinen", label: "青年向", prompt: "mature tone, subdued palette, detailed backgrounds" },
        { id: "retro_90s", label: "90年代复古", prompt: "retro 90s anime style, softer lines, classic cel look" },
        { id: "ghibli_like", label: "吉卜力感", prompt: "warm painterly backgrounds, gentle lighting, hand-drawn charm" },
        { id: SPECIAL_PRESETS.USE_REFERENCE, label: "📸 使用参考图", prompt: "", isSpecial: true },
    ],
    illustration: [
        { id: "watercolor", label: "水彩", prompt: "watercolor washes, soft edges, paper texture" },
        { id: "oil_paint", label: "油画", prompt: "oil paint texture, layered brush strokes, rich colors" },
        { id: "gouache", label: "丙烯", prompt: "gouache paint, matte finish, bold color blocks" },
        { id: "flat_vector", label: "扁平插画", prompt: "flat vector shapes, clean geometry, minimal shading" },
        { id: SPECIAL_PRESETS.USE_REFERENCE, label: "📸 使用参考图", prompt: "", isSpecial: true },
    ],
    three_d: [
        { id: "realistic_cgi", label: "写实CG", prompt: "photorealistic CGI, realistic materials, ray-traced lighting" },
        { id: "pixar_like", label: "动画电影", prompt: "stylized 3D, soft global illumination, friendly proportions" },
        { id: "low_poly", label: "低多边形", prompt: "low poly geometry, simple shading, faceted surfaces" },
        { id: "toy_plastic", label: "玩具质感", prompt: "plastic toy materials, glossy surfaces, playful lighting" },
        { id: SPECIAL_PRESETS.USE_REFERENCE, label: "📸 使用参考图", prompt: "", isSpecial: true },
    ],
};

export function getStylePreset(
    representationType: RepresentationType,
    stylePresetId?: string | null
): StylePreset | null {
    if (!stylePresetId) return null;
    return STYLE_PRESET_CATALOG[representationType].find((preset) => preset.id === stylePresetId) || null;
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
