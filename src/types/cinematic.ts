/**
 * Panel-Level Cinematic Parameters
 * These parameters are shot-specific and should vary per panel
 */

/**
 * Time of day for natural lighting
 */
export type TimeOfDay =
    | 'golden_hour'   // Sunrise/sunset, warm golden light
    | 'blue_hour'     // Dawn/dusk, blue ambient glow
    | 'noon'          // Midday, harsh sunlight, strong shadows
    | 'night'         // Night time, low light, artificial lighting
    | 'overcast'      // Cloudy, soft diffused light
    | null;

/**
 * Camera focal length for perspective control
 */
export type FocalLength =
    | '16mm'   // Ultra-wide, architectural, expansive
    | '24mm'   // Wide, documentary feel
    | '35mm'   // Standard cinematic (most common)
    | '50mm'   // Natural human eye perspective
    | '85mm'   // Portrait, close-up, tight framing
    | 'macro'  // Extreme close-up, intricate detail
    | null;

/**
 * Depth of field for focus control
 */
export type DepthOfField =
    | 'shallow'  // Shallow DOF, subject sharp, background blur
    | 'medium'   // Medium DOF, balanced focus
    | 'deep'     // Deep DOF, everything in sharp focus
    | 'bokeh'    // Shallow with beautiful bokeh effect
    | null;

/**
 * Prompt text mappings for time of day
 */
export const TIME_OF_DAY_PROMPTS: Record<NonNullable<TimeOfDay>, string> = {
    'golden_hour': 'golden hour lighting, warm sunset glow, soft golden light',
    'blue_hour': 'blue hour twilight, cool blue ambient tones, dusk atmosphere',
    'noon': 'midday harsh sunlight, strong shadows, bright overhead light',
    'night': 'night time, low light atmosphere, artificial lighting',
    'overcast': 'overcast sky, soft diffused light, even cloudy lighting'
};

/**
 * Prompt text mappings for focal length
 */
export const FOCAL_LENGTH_PROMPTS: Record<NonNullable<FocalLength>, string> = {
    '16mm': '16mm ultra-wide lens, expansive perspective, architectural framing',
    '24mm': '24mm wide angle lens, documentary feel, environmental context',
    '35mm': '35mm lens, cinematic perspective, classic film framing',
    '50mm': '50mm lens, natural human eye perspective, standard view',
    '85mm': '85mm portrait lens, tight composition, intimate framing',
    'macro': 'macro lens, extreme close-up, intricate detail focus'
};

/**
 * Prompt text mappings for depth of field
 */
export const DEPTH_OF_FIELD_PROMPTS: Record<NonNullable<DepthOfField>, string> = {
    'shallow': 'shallow depth of field, f/2.8, subject sharp with blurred background',
    'medium': 'medium depth of field, f/5.6, balanced focus range',
    'deep': 'deep depth of field, f/11, everything in sharp focus from foreground to background',
    'bokeh': 'shallow depth of field with beautiful bokeh, f/1.8, creamy smooth background blur'
};

/**
 * Helper to get time of day prompt
 */
export function getTimeOfDayPrompt(timeOfDay: TimeOfDay): string | null {
    if (!timeOfDay) return null;
    return TIME_OF_DAY_PROMPTS[timeOfDay] || null;
}

/**
 * Helper to get focal length prompt
 */
export function getFocalLengthPrompt(focalLength: FocalLength): string | null {
    if (!focalLength) return null;
    return FOCAL_LENGTH_PROMPTS[focalLength] || null;
}

/**
 * Helper to get depth of field prompt
 */
export function getDepthOfFieldPrompt(depthOfField: DepthOfField): string | null {
    if (!depthOfField) return null;
    return DEPTH_OF_FIELD_PROMPTS[depthOfField] || null;
}

/**
 * Combine all panel cinematic parameters into a prompt string
 */
export function getPanelCinematicPrompt(params: {
    timeOfDay?: TimeOfDay;
    focalLength?: FocalLength;
    depthOfField?: DepthOfField;
}): string | null {
    const parts: string[] = [];

    if (params.timeOfDay) {
        const prompt = getTimeOfDayPrompt(params.timeOfDay);
        if (prompt) parts.push(prompt);
    }

    if (params.focalLength) {
        const prompt = getFocalLengthPrompt(params.focalLength);
        if (prompt) parts.push(prompt);
    }

    if (params.depthOfField) {
        const prompt = getDepthOfFieldPrompt(params.depthOfField);
        if (prompt) parts.push(prompt);
    }

    return parts.length > 0 ? parts.join(', ') : null;
}
