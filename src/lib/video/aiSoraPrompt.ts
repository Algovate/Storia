/**
 * AI Video Prompt Builder
 * 
 * Uses deterministic templates to generate optimized prompts for Sora 2.
 * Templates are loaded from config/sora-templates.yaml for easy customization.
 */

import { SORA_STYLES } from './soraStyles';
import { getSoraTemplatesConfig } from '@/lib/config/server';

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

// Helper: Format undefined/null to default or empty
const fmt = (val: unknown, fallback: string = "") => {
    if (val === null || val === undefined) return fallback;
    const strVal = String(val);
    return strVal.trim().length > 0 ? strVal : fallback;
};

/**
 * Get nested value from object by path (e.g., "styleConfig.colorContext")
 */
function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
    const parts = path.split('.');
    let current: unknown = obj;
    for (const part of parts) {
        if (current == null || typeof current !== 'object') return null;
        current = (current as Record<string, unknown>)[part];
    }
    return current;
}

/**
 * Extract structured fields from enrichmentContext
 */
function extractEnrichmentFields(enrichment: Record<string, unknown> | null): {
    visualDetails?: string;
    atmosphere?: string;
    lighting?: string;
    mood?: string;
    texture?: string;
} {
    if (!enrichment || typeof enrichment !== 'object') {
        return {};
    }

    return {
        visualDetails: typeof enrichment.visualDetails === 'string' ? enrichment.visualDetails : undefined,
        atmosphere: typeof enrichment.atmosphere === 'string' ? enrichment.atmosphere : undefined,
        lighting: typeof enrichment.lighting === 'string' ? enrichment.lighting : undefined,
        mood: typeof enrichment.mood === 'string' ? enrichment.mood : undefined,
        texture: typeof enrichment.texture === 'string' ? enrichment.texture : undefined,
    };
}

/**
 * Calculate time segments based on duration
 */
function calculateTimeSegments(duration: number | undefined): string[] {
    if (!duration || duration <= 0) {
        return ['[0s-2s]', '[2s-5s]'];
    }

    const segments: string[] = [];
    if (duration <= 4) {
        segments.push('[0s-2s]', '[2s-4s]');
    } else if (duration <= 8) {
        segments.push('[0s-2s]', '[2s-4s]', '[4s-6s]', '[6s-8s]');
    } else if (duration <= 12) {
        segments.push('[0s-2s]', '[2s-4s]', '[4s-6s]', '[6s-8s]', '[8s-10s]', '[10s-12s]');
    } else {
        // For longer videos, use 2-second segments
        for (let i = 0; i < Math.min(duration, 20); i += 2) {
            const end = Math.min(i + 2, duration);
            segments.push(`[${i}s-${end}s]`);
        }
    }
    return segments;
}

/**
 * Resolve template string with field placeholders
 * Supports:
 * - ${field} - simple field
 * - ${field|default} - field with default value
 * - ${styleConfig.colorContext|default} - nested field with default
 * - ${field|prefix ${field} suffix} - default with nested field reference
 * - ${enrichment.visualDetails} - extract from enrichmentContext object
 */
function resolveTemplate(template: string, input: SoraPromptInput): string {
    // First pass: resolve nested defaults that reference other fields
    let resolved = template.replace(/\$\{([^}]+)\}/g, (_match, expr) => {
        const parts = expr.split('|');
        const fieldPath = parts[0].trim();
        let defaultValue = parts[1]?.trim() || "";

        // Resolve nested ${field} references in default value
        if (defaultValue.includes('${')) {
            defaultValue = defaultValue.replace(/\$\{([^}]+)\}/g, (_m: string, nestedExpr: string) => {
                const nestedPath = nestedExpr.trim();
                let nestedValue: unknown;
                if (nestedPath.includes('.')) {
                    nestedValue = getNestedValue(input as unknown as Record<string, unknown>, nestedPath);
                } else {
                    nestedValue = (input as unknown as Record<string, unknown>)[nestedPath];
                }
                return fmt(nestedValue as string | null | undefined, "");
            });
        }

        // Handle nested paths (e.g., styleConfig.colorContext)
        let value: unknown;
        if (fieldPath.includes('.')) {
            value = getNestedValue(input as unknown as Record<string, unknown>, fieldPath);
        } else {
            value = (input as unknown as Record<string, unknown>)[fieldPath];
        }

        // Handle special cases for enrichmentContext fields
        if (fieldPath.startsWith('enrichment.')) {
            const enrichmentField = fieldPath.replace('enrichment.', '');
            const enrichmentFields = extractEnrichmentFields(input.enrichmentContext as Record<string, unknown> | null);
            value = enrichmentFields[enrichmentField as keyof typeof enrichmentFields];
        } else if (fieldPath === 'enrichmentContext' && value) {
            // If used directly, extract all fields as a combined string
            const enrichmentFields = extractEnrichmentFields(value as Record<string, unknown>);
            const parts: string[] = [];
            if (enrichmentFields.visualDetails) parts.push(enrichmentFields.visualDetails);
            if (enrichmentFields.atmosphere) parts.push(enrichmentFields.atmosphere);
            if (enrichmentFields.lighting) parts.push(enrichmentFields.lighting);
            if (enrichmentFields.mood) parts.push(enrichmentFields.mood);
            if (enrichmentFields.texture) parts.push(enrichmentFields.texture);
            value = parts.length > 0 ? parts.join(', ') : null;
        }

        // Handle time segments based on duration
        if (fieldPath === 'timeSegments') {
            const segments = calculateTimeSegments(input.duration);
            value = segments.join(', ');
        }

        // Special handling for timeOfDay with prefix
        if (fieldPath === 'timeOfDay' && value && defaultValue.includes('Time:')) {
            // Replace the placeholder in the default value
            // Use string concatenation to avoid template literal lint warning
            const placeholder = '$' + '{timeOfDay}';
            return defaultValue.replace(placeholder, String(value));
        }

        // Format the value
        return fmt(value as string | null | undefined, defaultValue);
    });

    // Second pass: clean up any remaining unresolved placeholders in defaults
    resolved = resolved.replace(/\$\{([^}]+)\}/g, (_match, expr) => {
        const parts = expr.split('|');
        const fieldPath = parts[0].trim();
        const defaultValue = parts[1]?.trim() || "";

        let value: unknown;

        // Handle enrichment fields
        if (fieldPath.startsWith('enrichment.')) {
            const enrichmentField = fieldPath.replace('enrichment.', '');
            const enrichmentFields = extractEnrichmentFields(input.enrichmentContext as Record<string, unknown> | null);
            value = enrichmentFields[enrichmentField as keyof typeof enrichmentFields];
        } else if (fieldPath === 'timeSegments') {
            const segments = calculateTimeSegments(input.duration);
            value = segments.join(', ');
        } else if (fieldPath.includes('.')) {
            value = getNestedValue(input as unknown as Record<string, unknown>, fieldPath);
        } else {
            value = (input as unknown as Record<string, unknown>)[fieldPath];
        }

        return fmt(value as string | null | undefined, defaultValue);
    });

    // Third pass: clean up empty lines and lines with only labels
    // Remove lines that are empty or only contain labels without values (e.g., "Character: " or "Time: ")
    const lines = resolved.split('\n');
    const cleanedLines = lines.filter(line => {
        const trimmed = line.trim();
        // Skip empty lines
        if (!trimmed) return false;
        // Skip lines that are just labels without values (e.g., "Character: ", "Time: ", "Camera Style: ")
        // This pattern matches lines ending with ": " or ": " followed by nothing meaningful
        if (/^[A-Za-z\s]+:\s*$/.test(trimmed)) return false;
        return true;
    });

    return cleanedLines.join('\n');
}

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
                const result = resolveTemplate(templateString, input).trim();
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
    return FALLBACK_TEMPLATES[styleKey] || FALLBACK_TEMPLATES['NARRATIVE_CINEMA'];
}

// Fallback templates (used if config file is missing or template not found)
const FALLBACK_TEMPLATES: Record<string, (i: SoraPromptInput) => string> = {
    'PRODUCT_MACRO': (i: SoraPromptInput) => `
STYLE: PRODUCT_MACRO
Subject Description: ${fmt(i.action)}
Visuals & Camera: Macro/Close-up, ${fmt(i.focalLength, "100mm macro lens")}, ${fmt(i.depthOfField, "shallow depth of field")}, ${fmt(i.cameraMotion, "slow parallax movement")}
Lighting: ${fmt(i.styleConfig?.lightingContext, "Studio lighting, softbox, rim light")}
Color Grading: ${fmt(i.styleConfig?.colorContext, "Vibrant, commercial look")}
Physics & Details: Focus on surface texture, material properties, and physics interactions. ${fmt(i.styleDetail)}
Action: [0s-5s] ${fmt(i.action)}
`.trim(),

    'ABSTRACT_DYNAMIC': (i: SoraPromptInput) => `
STYLE: ABSTRACT_DYNAMIC
Core Concept: ${fmt(i.action)}
Visual Style: ${fmt(i.styleDetail, "Glitch art, surreal, datamosh, experimental")}
Color Grading: ${fmt(i.styleConfig?.colorContext, "High saturation")}
Camera: ${fmt(i.cameraMotion, "Disorienting, fast-paced, non-traditional angles")}
Sequence:
- [0s-2s]: ${fmt(i.action)} (Fast cut)
- [2s-5s]: Evolving variations of ${fmt(i.action)}
`.trim(),

    'NARRATIVE_CINEMA': (i: SoraPromptInput) => `
STYLE: NARRATIVE_CINEMA
Context: ${fmt(i.previousShotContext, "Establishing shot")}
Scene Settings: ${fmt(i.settingContext, i.styleConfig?.globalTone || "Cinematic setting")}
Visuals:
- Camera: ${fmt(i.cameraType, "Medium Shot")}, ${fmt(i.cameraMotion, "Slow gimbal push-in")}, ${fmt(i.focalLength, "35mm")}
- Lighting: ${fmt(i.timeOfDay) ? `Time: ${i.timeOfDay}. ` : ""}${fmt(i.styleConfig?.lightingContext, "Cinematic lighting, natural looking")}
- Grade: ${fmt(i.styleConfig?.colorContext, "Cinematic grade, film look")}
Character: ${fmt(i.characterContext, "Main subject")}
Details: ${fmt(i.enrichmentContext ? JSON.stringify(i.enrichmentContext) : "")}
Action Timeline:
- [0s-2s]: ${fmt(i.action)} (Start)
- [2s-5s]: ${fmt(i.action)} (Continuation and reaction)
`.trim(),

    'VINTAGE_REALISM': (i: SoraPromptInput) => `
STYLE: VINTAGE_REALISM
Format: ${fmt(i.styleDetail, "VHS, 16mm, CCTV, or Bodycam footage")}
Artifacts: ${fmt(i.styleConfig?.textureContext, "Film grain, chromatic aberration, scanlines")}
Time & Location: ${fmt(i.timeOfDay, "Unspecified time")}, ${fmt(i.settingContext, "Real-world location")}
Subject: ${fmt(i.action)} (Candid, unscripted feel)
Camera: ${fmt(i.cameraMotion, "Handheld, raw, imperfect framing")}
`.trim(),

    'WORLD_ENVIRONMENT': (i: SoraPromptInput) => `
STYLE: WORLD_ENVIRONMENT
Location: ${fmt(i.settingContext, i.action)}
Camera Flight: ${fmt(i.cameraMotion, "Drone FPV, wide orbit, slow flyover")}, ${fmt(i.focalLength, "Wide angle 16mm")}
Color Grading: ${fmt(i.styleConfig?.colorContext, "Naturalistic, cinematic, 8k")}
Time & Weather: ${fmt(i.timeOfDay, "Golden hour")}, ${fmt(i.styleConfig?.lightingContext, "Natural light")}
Details: ${fmt(i.enrichmentContext ? JSON.stringify(i.enrichmentContext) : "High fidelity textures, realistic environment interactions")}
Action: ${fmt(i.action)}
`.trim(),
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
    const defaultNegative = "blurry, low quality, distorted, watermark, text overlay, static image, jittery, low quality, morphing artifacts, bad anatomy";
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
