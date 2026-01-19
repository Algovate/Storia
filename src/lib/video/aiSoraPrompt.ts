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
 * Throws error if template is not found or cannot be loaded
 */
function getTemplateFunction(styleKey: string): (i: SoraPromptInput) => string {
    const config = getSoraTemplatesConfig();
    const templateString = config.templates[styleKey];

    if (!templateString) {
        throw new Error(
            `Template not found in config for style: ${styleKey}. ` +
            `Available styles: ${Object.keys(config.templates).join(', ')}. ` +
            `Please check the template file format and ensure it contains a 'template' field.`
        );
    }

    console.log(`[AISoraPrompt] Using template from config for style: ${styleKey}`);
    return (input: SoraPromptInput) => {
        const resolved = resolveTemplate(templateString, input);
        const result = postProcessTemplate(resolved).trim();
        console.log(`[AISoraPrompt] Template resolved, result length: ${result.length}`);
        return result;
    };
}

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
