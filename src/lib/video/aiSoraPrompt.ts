/**
 * AI Video Prompt Builder
 * 
 * Uses deterministic templates to generate optimized prompts for Sora 2.
 * Templates are loaded from config/sora-templates.yaml for easy customization.
 */

import { SORA_STYLES } from './soraStyles';
import { getSoraTemplatesConfig } from '@/lib/config/server';
import { resolveTemplate, postProcessTemplate } from './templateEngine';
import { getStrictNegativePrompt } from '@/lib/ai/prompts';

// Re-export for backward compatibility
export { SORA_STYLES };

// =============================================================================
// Types
// =============================================================================

export interface SoraPromptInput {
    /** Scene/action description from panel */
    action: string;
    /** Camera motion type */
    cameraMotion?: string | null;
    /** Camera type/angle */
    cameraType?: string | null;
    /** Emotional tone */
    emotion?: string | null;
    /** Rhythm tag for pacing */
    rhythmTag?: string | null;
    /** Video duration in seconds */
    duration?: number;
    /** JSON string or object with AI enriched details */
    enrichmentContext?: Record<string, unknown> | null;
    /** Persistent character definitions and appearance */
    characterContext?: string | null;
    /** Persistent setting/environment description */
    settingContext?: string | null;
    /** Narrative context from previous shot */
    previousShotContext?: string | null;
    /** User defined negative prompt to guide avoidance */
    negativePrompt?: string | null;
    /** Global style configuration from Series/Episode */
    styleConfig?: {
        colorContext?: string | null;
        lightingContext?: string | null;
        textureContext?: string | null;
        cameraContext?: string | null;
        globalTone?: string | null;
    };
    /** Aspect ratio hint for composition (e.g. "16:9", "9:16") */
    aspectRatio?: string | null;
    /** Additional style details as free-form supplement */
    styleDetail?: string | null;

    /** Panel-specific cinematic parameters (shot-level control) */
    timeOfDay?: string | null;      // golden_hour, blue_hour, noon, night, overcast
    focalLength?: string | null;    // 16mm, 24mm, 35mm, 50mm, 85mm, macro
    depthOfField?: string | null;   // shallow, medium, deep, bokeh
    /** Manual Sora Generation Style Override */
    targetStyle?: SoraGenerationStyle | null;
    /** Shot Timeline from keyframes (formatted string, reference: sora.prompt Optimized Shot List format) */
    shotTimeline?: string | null;
}

export type SoraGenerationStyle =
    | 'PRODUCT_MACRO'
    | 'ABSTRACT_DYNAMIC'
    | 'NARRATIVE_CINEMA'
    | 'VINTAGE_REALISM'
    | 'WORLD_ENVIRONMENT';

export interface SoraPromptResult {
    /** Optimized prompt for Sora */
    prompt: string;
    /** Suggested negative prompt */
    negativePrompt: string;
    /** Confidence score 0-1 */
    confidence: number;
    /** System prompt used for generated logic display */
    systemPrompt?: string;
}

// =============================================================================
// Template Logic
// =============================================================================
// Note: Template resolution logic has been moved to templateEngine.ts
// This module now uses the unified template engine

/**
 * Get template function for a given style
 * Falls back to hardcoded templates if config is not available
 */
function getTemplateFunction(styleKey: string): (i: SoraPromptInput) => string {
    try {
        const config = getSoraTemplatesConfig();
        const templateString = config.templates[styleKey];

        if (templateString) {
            console.log(`[AISoraPrompt] Using template from config for style: ${styleKey}`);
            return (input: SoraPromptInput) => {
                const resolved = resolveTemplate(templateString, input);
                const result = postProcessTemplate(resolved).trim();
                console.log(`[AISoraPrompt] Template resolved, result length: ${result.length}`);
                return result;
            };
        } else {
            console.warn(`[AISoraPrompt] Template not found in config for style: ${styleKey}, available styles: ${Object.keys(config.templates).join(', ')}`);
        }
    } catch (error) {
        console.error(`[AISoraPrompt] Failed to load template for ${styleKey}, using fallback`, error);
        console.error(`[AISoraPrompt] Error details:`, error instanceof Error ? error.stack : String(error));
    }

    // Fallback to hardcoded templates
    console.log(`[AISoraPrompt] Using fallback template for style: ${styleKey}`);
    return (input: SoraPromptInput) => {
        const fallbackFn = FALLBACK_TEMPLATES[styleKey] || FALLBACK_TEMPLATES['NARRATIVE_CINEMA'];
        const fallbackResult = fallbackFn(input);
        // Process fallback result through template engine for consistency
        return postProcessTemplate(fallbackResult).trim();
    };
}

// Fallback templates (used if config file is missing or template not found)
const FALLBACK_TEMPLATES: Record<string, (i: SoraPromptInput) => string> = {
    'PRODUCT_MACRO': (i: SoraPromptInput) => {
        // Use template engine for fallback templates too
        const template = `
STYLE: PRODUCT_MACRO
Subject Description: ${i.action || ''}
${i.styleConfig?.globalTone ? `Tone: ${i.styleConfig.globalTone}` : ''}
Visuals & Camera: Macro/Close-up, ${i.focalLength || '100mm macro lens'}, ${i.depthOfField || 'shallow depth of field'}, ${i.cameraMotion || 'slow parallax movement'}
${i.styleConfig?.cameraContext ? `Camera Language: ${i.styleConfig.cameraContext}` : ''}
Lighting: ${i.styleConfig?.lightingContext || 'Studio lighting, softbox, rim light'}
Color Grade: ${i.styleConfig?.colorContext || 'Vibrant, commercial look'}
Texture/Film: ${i.styleConfig?.textureContext || 'Clean, polished surface texture'}
Physics & Details: Focus on surface texture, material properties, and physics interactions. ${i.styleDetail || ''}
Action: [0s-5s] ${i.action || ''}
`;
        return resolveTemplate(template, i);
    },

    'ABSTRACT_DYNAMIC': (i: SoraPromptInput) => {
        const template = `
STYLE: ABSTRACT_DYNAMIC
Core Concept: ${i.action || ''}
${i.styleConfig?.globalTone ? `Tone: ${i.styleConfig.globalTone}` : ''}
Visual Style: ${i.styleDetail || 'Glitch art, surreal, datamosh, experimental'}
Lighting: ${i.styleConfig?.lightingContext || 'Dynamic, high contrast lighting'}
Color Grade: ${i.styleConfig?.colorContext || 'High saturation'}
Texture/Film: ${i.styleConfig?.textureContext || 'Digital artifacts, glitch textures'}
Camera: ${i.cameraMotion || 'Disorienting, fast-paced, non-traditional angles'}
${i.styleConfig?.cameraContext ? `Camera Language: ${i.styleConfig.cameraContext}` : ''}
Sequence:
- [0s-2s]: ${i.action || ''} (Fast cut)
- [2s-5s]: Evolving variations of ${i.action || ''}
`;
        return resolveTemplate(template, i);
    },

    'NARRATIVE_CINEMA': (i: SoraPromptInput) => {
        const template = `
STYLE: NARRATIVE_CINEMA
Context: ${i.previousShotContext || 'Establishing shot'}
Scene Settings: ${i.settingContext || i.styleConfig?.globalTone || 'Cinematic setting'}
${i.styleConfig?.globalTone ? `Tone: ${i.styleConfig.globalTone}` : ''}
Visuals:
- Camera: ${i.cameraType || 'Medium Shot'}, ${i.cameraMotion || 'Slow gimbal push-in'}, ${i.focalLength || '35mm'}
${i.styleConfig?.cameraContext ? `- Camera Language: ${i.styleConfig.cameraContext}` : ''}
- Lighting: ${i.timeOfDay ? `Time: ${i.timeOfDay}. ` : ''}${i.styleConfig?.lightingContext || 'Cinematic lighting, natural looking'}
- Color Grade: ${i.styleConfig?.colorContext || 'Cinematic grade, film look'}
- Texture/Film: ${i.styleConfig?.textureContext || 'Film grain, cinematic texture'}
Character: ${i.characterContext || 'Main subject'}
Details: ${i.enrichmentContext ? JSON.stringify(i.enrichmentContext) : ''}
Action Timeline:
${i.shotTimeline ? i.shotTimeline : `- [0s-2s]: ${i.action || ''} (Start)
- [2s-5s]: ${i.action || ''} (Continuation and reaction)`}
`;
        return resolveTemplate(template, i);
    },

    'VINTAGE_REALISM': (i: SoraPromptInput) => {
        const template = `
STYLE: VINTAGE_REALISM
Format: ${i.styleDetail || 'VHS, 16mm, CCTV, or Bodycam footage'}
${i.styleConfig?.globalTone ? `Tone: ${i.styleConfig.globalTone}` : ''}
Texture/Film: ${i.styleConfig?.textureContext || 'Film grain, chromatic aberration, scanlines'}
Time & Location: ${i.timeOfDay || 'Unspecified time'}, ${i.settingContext || 'Real-world location'}
Lighting: ${i.styleConfig?.lightingContext || 'Natural, unscripted'}
Color Grade: ${i.styleConfig?.colorContext || 'Vintage color grading, desaturated tones'}
Subject: ${i.action || ''} (Candid, unscripted feel)
Camera: ${i.cameraMotion || 'Handheld, raw, imperfect framing'}
${i.styleConfig?.cameraContext ? `Camera Language: ${i.styleConfig.cameraContext}` : ''}
`;
        return resolveTemplate(template, i);
    },

    'WORLD_ENVIRONMENT': (i: SoraPromptInput) => {
        const template = `
STYLE: WORLD_ENVIRONMENT
Location: ${i.settingContext || i.action || ''}
${i.styleConfig?.globalTone ? `Tone: ${i.styleConfig.globalTone}` : ''}
Camera Flight: ${i.cameraMotion || 'Drone FPV, wide orbit, slow flyover'}, ${i.focalLength || 'Wide angle 16mm'}
${i.styleConfig?.cameraContext ? `Camera Language: ${i.styleConfig.cameraContext}` : ''}
Lighting: ${i.styleConfig?.lightingContext || 'Natural light'}
Color Grade: ${i.styleConfig?.colorContext || 'Naturalistic, cinematic, 8k'}
Texture/Film: ${i.styleConfig?.textureContext || 'Natural textures, realistic materials'}
Time & Weather: ${i.timeOfDay || 'Golden hour'}
Details: ${i.enrichmentContext ? JSON.stringify(i.enrichmentContext) : 'High fidelity textures, realistic environment interactions'}
Action: ${i.action || ''}
`;
        return resolveTemplate(template, i);
    },
};

/**
 * Generate an optimized prompt for Sora 2 using deterministic templates.
 * Templates are loaded from config/sora-templates.yaml.
 */
export async function generateSoraPrompt(
    input: SoraPromptInput
): Promise<SoraPromptResult> {
    // 1. Determine Style
    // Default to NARRATIVE_CINEMA if not specified or invalid
    const styleKey = input.targetStyle || 'NARRATIVE_CINEMA';
    const templateFn = getTemplateFunction(styleKey);

    // 2. Generate Prompt using Template
    const generatedPrompt = templateFn(input);

    // 3. Construct Negative Prompt
    const defaultNegative = `blurry, low quality, distorted, jittery, low quality, morphing artifacts, bad anatomy, ${getStrictNegativePrompt()}`;
    const userNegative = input.negativePrompt || "";
    // Dedup simple merge
    const combinedNegative = [defaultNegative, userNegative]
        .filter(Boolean)
        .join(", ");

    return {
        prompt: generatedPrompt,
        negativePrompt: combinedNegative,
        confidence: 1.0,
    };
}
