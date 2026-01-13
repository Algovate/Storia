/**
 * Style preset configuration
 * Maps preset IDs to default values for granular style parameters
 */
export interface StylePresetConfig {
    colorPalette?: string;
    lightingStyle?: string;
    textureStyle?: string;
    cinematicStyle?: string;  // Changed from cameraLanguage - now abstract shooting style
    toneGuideline?: string;
}

/**
 * Predefined style presets
 */
export const STYLE_PRESETS: Record<string, StylePresetConfig> = {
    // 黑白漫画
    'monochrome': {
        colorPalette: 'Monochrome, high contrast B&W, dramatic shadows',
        lightingStyle: 'Hard lighting, film noir shadows, dramatic contrast',
        textureStyle: 'Ink wash, halftone dots, gritty texture',
        cinematicStyle: 'cinematic',  // Professional filmmaking
        toneGuideline: 'Dramatic, noir atmosphere, intense'
    },

    // 轻彩漫画
    'light_color': {
        colorPalette: 'Pastel tones, soft watercolor palette',
        lightingStyle: 'Soft, diffused natural light',
        textureStyle: 'Watercolor texture, gentle linework',
        cinematicStyle: 'documentary',  // Natural, observational
        toneGuideline: 'Gentle, heartwarming, slice-of-life'
    },

    // 美漫风格
    'american_comic': {
        colorPalette: 'Bold primary colors, pop art vibrancy',
        lightingStyle: 'High contrast, dramatic shadows, comic book inking',
        textureStyle: 'Ben-Day dots, bold ink lines, comic texture',
        cinematicStyle: 'music_video',  // Dynamic, creative angles
        toneGuideline: 'Action-packed, heroic, dynamic'
    },

    // 水墨质感
    'ink_wash': {
        colorPalette: 'Traditional Chinese ink gradations, sepia tones',
        lightingStyle: 'Soft ambient light, misty atmosphere',
        textureStyle: 'Traditional Chinese ink wash, rice paper texture',
        cinematicStyle: 'documentary',  // Observational, traditional
        toneGuideline: 'Contemplative, traditional, poetic'
    },

    // 动作漫画
    'action_comic': {
        colorPalette: 'Saturated colors, high energy palette',
        lightingStyle: 'Dynamic lighting, motion blur, speed lines',
        textureStyle: 'Sharp inking, dynamic effects, action lines',
        cinematicStyle: 'music_video',  // Extreme angles, dynamic
        toneGuideline: 'High-octane, explosive, intense action'
    },

    // Anime/动画
    'anime': {
        colorPalette: 'Vibrant anime colors, cel-shaded palette',
        lightingStyle: 'Anime-style lighting, dramatic backlighting',
        textureStyle: 'Cel-shaded, clean digital finish',
        cinematicStyle: 'cinematic',  // Anime cinematography
        toneGuideline: 'Dramatic, emotional, anime storytelling'
    },

    // Live Action/真人
    'live_action': {
        colorPalette: 'Naturalistic, realistic color grading',
        lightingStyle: 'Three-point lighting, professional cinematography',
        textureStyle: 'Film grain, subtle texture',
        cinematicStyle: 'cinematic',  // Professional filmmaking
        toneGuideline: 'Realistic, grounded, cinematic'
    },

    // Illustration/插画
    'illustration': {
        colorPalette: 'Artistic palette, illustrated colors',
        lightingStyle: 'Painterly lighting, artistic interpretation',
        textureStyle: 'Brush strokes, illustrative texture',
        cinematicStyle: 'documentary',  // Natural artistic feel
        toneGuideline: 'Artistic, expressive, illustrated storytelling'
    },

    // 3D
    'three_d': {
        colorPalette: 'CG render colors, digital palette',
        lightingStyle: 'Volumetric CG lighting, rendered quality',
        textureStyle: 'High-res textures, 3D render quality',
        cinematicStyle: 'cinematic',  // Virtual camera work
        toneGuideline: 'Modern, digital, next-gen visuals'
    }
};

/**
 * Get style preset configuration by preset identifier
 * Returns undefined if preset doesn't exist
 */
export function getStylePreset(presetId: string | null | undefined): StylePresetConfig | undefined {
    if (!presetId) return undefined;
    return STYLE_PRESETS[presetId.toLowerCase()];
}
