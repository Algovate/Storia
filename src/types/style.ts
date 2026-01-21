/**
 * Cinematic shooting style options
 * Defines abstract shooting styles that can be applied series/episode-wide
 */
export type CinematicStyle =
    | 'cinematic'        // Professional filmmaking (三点布光、经典构图)
    | 'documentary'      // Documentary style (自然光、手持跟拍)
    | 'music_video'      // Music video style (创意角度、动态运镜)
    | 'vlog'             // Vlog/POV style (第一人称、亲近感)
    | 'surveillance'     // CCTV/security cam (固定角度、监控感)
    | 'three_view'       // Schematic reference (三视图)
    | null;

/**
 * Mapping from CinematicStyle to prompt text
 */
export const CINEMATIC_STYLE_PROMPTS: Record<NonNullable<CinematicStyle>, string> = {
    'cinematic': 'cinematic camera work, professional three-point lighting, classic film composition',
    'documentary': 'documentary style, natural lighting, handheld camera, observational cinematography',
    'music_video': 'music video aesthetics, creative camera angles, dynamic camera movement, artistic framing',
    'vlog': 'vlog style, POV perspective, intimate first-person feel, casual framing',
    'surveillance': 'security camera footage, fixed angle, CCTV aesthetic, surveillance monitoring style',
    'three_view': 'schematic reference sheet, three views, orthographic projection, front view, side view, top view, plain background'
};

/**
 * Helper to get prompt text for a cinematic style
 */
export function getCinematicStylePrompt(style: CinematicStyle): string | null {
    if (!style) return null;
    return CINEMATIC_STYLE_PROMPTS[style] || null;
}

/**
 * Style locks configuration for series-level style enforcement
 */
export interface StyleLocks {
    /** Locked field names that cannot be overridden by episodes */
    lockedFields?: string[]; // e.g., ["colorPalette", "lightingStyle", "textureStyle", "cinematicStyle"]
    
    /** Whether episodes can override unlocked fields */
    allowEpisodeOverride?: boolean; // Default: true
    
    /** Whether to force sync style to all episodes when series style is updated */
    forceSyncToEpisodes?: boolean; // Default: false
}
