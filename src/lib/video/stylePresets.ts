/**
 * Style Preset Configurations
 * Maps stylePreset identifiers to default style parameter values
 * These can be overridden by explicit Episode/Series style fields
 */

export interface StylePresetConfig {
    colorPalette?: string;
    lightingStyle?: string;
    textureStyle?: string;
    cameraLanguage?: string;
    toneGuideline?: string;
}

export const STYLE_PRESETS: Record<string, StylePresetConfig> = {
    // 黑白漫画
    'monochrome': {
        colorPalette: 'Monochrome, high contrast black and white, film noir palette',
        lightingStyle: 'Hard lighting, dramatic shadows, film noir chiaroscuro',
        textureStyle: 'Ink wash, halftone dots, comic book texture',
        cameraLanguage: 'Classic comic framing, dutch angles for drama',
        toneGuideline: 'Dramatic, noir atmosphere, suspenseful'
    },

    // 轻彩漫画
    'light_color': {
        colorPalette: 'Soft pastel colors, watercolor palette, gentle saturation',
        lightingStyle: 'Soft, diffused lighting, gentle shadows',
        textureStyle: 'Watercolor texture, soft grain, hand-drawn feel',
        cameraLanguage: 'Steady, traditional comic panels',
        toneGuideline: 'Light-hearted, whimsical, gentle'
    },

    // 美漫风格
    'american_comic': {
        colorPalette: 'Bold primary colors, high saturation, comic book palette',
        lightingStyle: 'Sharp lighting, strong rim lights, heroic highlights',
        textureStyle: 'Bold outlines, Ben-Day dots, comic book texture',
        cameraLanguage: 'Dynamic angles, hero shots, action emphasis',
        toneGuideline: 'Epic, heroic, action-packed'
    },

    // 水墨质感
    'ink_wash': {
        colorPalette: 'Monochrome ink gradients, traditional Chinese palette',
        lightingStyle: 'Soft, atmospheric, misty lighting',
        textureStyle: 'Ink wash, rice paper texture, brush strokes',
        cameraLanguage: 'Traditional Chinese painting composition, scroll-like framing',
        toneGuideline: 'Poetic, contemplative, traditional'
    },

    // 动作漫画
    'action_comic': {
        colorPalette: 'High contrast, saturated colors, explosive palette',
        lightingStyle: 'Dynamic lighting, motion blur highlights, impact flashes',
        textureStyle: 'Speed lines, motion blur, kinetic texture',
        cameraLanguage: 'Extreme angles, crash zooms, dynamic movement',
        toneGuideline: 'Intense, fast-paced, explosive'
    },

    // Anime/动画
    'anime': {
        colorPalette: 'Vibrant anime colors, cel-shaded palette',
        lightingStyle: 'Anime-style lighting, soft shadows, glowing highlights',
        textureStyle: 'Cel-shaded, smooth gradients, anime aesthetic',
        cameraLanguage: 'Anime camera work, dramatic zooms, sakuga moments',
        toneGuideline: 'Expressive, dramatic, anime-style emotion'
    },

    // Live Action/真人
    'live_action': {
        colorPalette: 'Naturalistic color grading, cinematic LUT',
        lightingStyle: 'Cinematic three-point lighting, naturalistic',
        textureStyle: 'Film grain, photorealistic texture',
        cameraLanguage: 'Cinematic camera movement, professional filmmaking',
        toneGuideline: 'Realistic, grounded, cinematic'
    },

    // Illustration/插画
    'illustration': {
        colorPalette: 'Artistic palette, illustrative colors',
        lightingStyle: 'Painterly lighting, artistic atmosphere',
        textureStyle: 'Digital painting texture, brush strokes',
        cameraLanguage: 'Artistic composition, illustration framing',
        toneGuideline: 'Artistic, expressive, illustrative'
    },

    // 3D
    'three_d': {
        colorPalette: 'Rendered colors, PBR materials',
        lightingStyle: 'CG lighting, HDRI environment',
        textureStyle: '3D rendered, realistic materials, PBR textures',
        cameraLanguage: 'Virtual camera, CG cinematography',
        toneGuideline: 'Polished, rendered, 3D aesthetic'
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
