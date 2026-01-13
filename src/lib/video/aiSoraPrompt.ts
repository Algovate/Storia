/**
 * AI Video Prompt Builder
 * 
 * Uses Gemini AI to generate optimized prompts specifically for Sora 2
 * video generation. The prompts focus on explicit motion and camera
 * movements that Sora can understand and execute.
 */

import { unifiedAI as genAI } from '@/lib/ai/unifiedClient';
import { buildContentArray } from '@/lib/geminiConfig';
import { getEffectiveModel } from '@/lib/config/server';
import { getPanelCinematicPrompt, type TimeOfDay, type FocalLength, type DepthOfField } from '@/types/cinematic';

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
}

export interface SoraPromptResult {
    /** Optimized prompt for Sora */
    prompt: string;
    /** Suggested negative prompt */
    negativePrompt: string;
    /** Confidence score 0-1 */
    confidence: number;
}

// =============================================================================
// AI Prompt Generator
// =============================================================================

/**
 * Generate an optimized prompt for Sora 2 using AI
 */
export async function generateSoraPromptWithAI(
    input: SoraPromptInput
): Promise<SoraPromptResult> {
    const enrichmentStr = input.enrichmentContext
        ? JSON.stringify(input.enrichmentContext, null, 2)
        : "None";

    const systemPrompt = `You are an expert video director specializing in AI video generation with Sora 2.

Your task is to transform a static scene description into a highly detailed, cinematic video prompt.

GLOBAL STYLE CONTEXT (Priority Override):
${input.styleConfig?.globalTone ? `Tone: ${input.styleConfig.globalTone}` : ""}
${input.styleConfig?.colorContext ? `Color Palette: ${input.styleConfig.colorContext}` : ""}
${input.styleConfig?.lightingContext ? `Lighting Style: ${input.styleConfig.lightingContext}` : ""}
${input.styleConfig?.textureContext ? `Texture/Film Stock: ${input.styleConfig.textureContext}` : ""}
${input.styleConfig?.cameraContext ? `Camera Language: ${input.styleConfig.cameraContext}` : ""}
${input.aspectRatio ? `Target Aspect Ratio: ${input.aspectRatio} (Compose accordingly)` : ""}
${input.styleDetail ? `Additional Style Notes: ${input.styleDetail}` : ""}

STRUCTURED OUTPUT REQUIRED:
Select the most appropriate STYLE based on the content type:

STYLE: PRODUCT_MACRO (For Object/Food/Product - Focus on Physics/Texture):
"Subject Description: Detailed appearance...
Visuals & Camera: Macro/Close-up, specific lens (e.g. 100mm), depth of field...
Lighting: ${input.styleConfig?.lightingContext ? input.styleConfig.lightingContext : "Studio lighting, softbox, rim light"}...
Color Grading: ${input.styleConfig?.colorContext ? input.styleConfig.colorContext : "Vibrant, commercial look, high contrast"}...
Physics & Details: Surface texture, steam, droplets, weight...
Shot Flow: [0-2s] Action A (e.g. pour), [2-5s] Action B (e.g. settle)..."

STYLE: ABSTRACT_DYNAMIC (For Artistic/Music/Glitch/Montage):
"Core Concept...
Visual Style: Glitch art, surreal, datamosh, specific art style...
Color Grading: ${input.styleConfig?.colorContext ? input.styleConfig.colorContext : "Duotone, psychedelic, monochrome"}...
Sequence:
CUT1 (0.0-2.0s): Description...
CUT2 (2.0-4.0s): Description...
..."

STYLE: NARRATIVE_CINEMA (For Narrative/Character/Film):
"Context: ${input.previousShotContext ? `Continues from: ${input.previousShotContext}` : "(Optional) Continues from previous shot..."}
Scene Settings: ${input.settingContext ? input.settingContext : (input.styleConfig?.globalTone || "Location details, lighting, mood...")}
Visuals:
- Camera: ${input.styleConfig?.cameraContext ? input.styleConfig.cameraContext : "Angle, Movement (e.g. gimbal slow push-in), Lens (e.g. 35mm)"}...
- Lighting: ${input.styleConfig?.lightingContext ? input.styleConfig.lightingContext : "Key, Fill, Rim, Atmosphere (e.g. haze, volumetric)"}...
- Grade: ${input.styleConfig?.colorContext ? input.styleConfig.colorContext : "Palette anchors (e.g. teal/orange), Film grain"}...
Character: ${input.characterContext ? input.characterContext : "Appearance details, position..."}
Action Timeline (CRITICAL):
- [0s-2s]: Start action...
- [2s-4s]: Middle action...
- [4s-5s]: End action..."

STYLE: VINTAGE_REALISM (For VHS/Documentary/CCTV/Found Footage):
"Format: VHS, 16mm, CCTV, Bodycam, Home Video...
Artifacts: ${input.styleConfig?.textureContext ? input.styleConfig.textureContext : "Film grain, chromatic aberration, scanlines, shaky cam, auto-exposure hunting"}...
Time & Location: Timestamp overlay (optional), specific era (e.g. late 90s)...
Subject: Candid movement, breaking 4th wall, imperfect framing..."

STYLE: WORLD_ENVIRONMENT (For Environment/Landscape/Drone):
"Location: ${input.settingContext ? input.settingContext : "Geography, architecture, scale..."}
Camera Flight: Drone maneuvers (e.g. FPV dive, slow orbit), speed, altitude...
Color Grading: ${input.styleConfig?.colorContext ? input.styleConfig.colorContext : "Naturalistic, National Geographic style, cinematic"}...
Time & Weather: exact time of day, weather conditions, atmosphere...
Details: Crowd movement, cars, vegetation sway (if applicable)..."

IMPORTANT GUIDELINES:
1. **Time-Segmentation**: Sora 2 works best when actions are mapped to specific times (e.g. "[0-2s]"). Use this for all dynamic styles.
2. **Explicit Motion**: Avoid "moving". Use "accelerates", "drifts", "strides", "orbits".
3. **Camera Upgrade**: If input Camera Motion is basic (e.g. "static", "pan"), UPGRADE it to a cinematic equivalent (e.g. "slow handheld drift", "parallax tracking") that fits the styles.
4. **Professional Terminology**: Use terms like "f-stop", "shutter angle", "raking light", "dolly zoom".
5. **Context Integration**: Use the provided Character, Setting, and Global Style context to ensure consistency.

Input scene: ${input.action}
Camera motion: ${input.cameraMotion || 'not specified'} (Upgrade this to be cinematic)
Camera type: ${input.cameraType || 'medium shot'}
Emotion: ${input.emotion || 'neutral'}
Pacing: ${input.rhythmTag || 'normal'}
Duration: ${input.duration || 5} seconds
Enriched Details (Use these if helpful):
${enrichmentStr}
User Avoidance Instructions (Negative Prompt): ${input.negativePrompt || 'None'}

Generate a JSON response:
{
  "prompt": "The full, structured prompt text",
  "negativePrompt": "Combined negative prompt (standard artifacts + user avoidance)...",
  "confidence": 0.0-1.0
}`;

    try {
        const contents = buildContentArray(systemPrompt);
        const response = await genAI.models.generateContent({
            model: getEffectiveModel('video_prompt_generation'),
            contents,
            config: {
                responseMimeType: 'application/json',
            },
        });

        const text = response.text?.trim() || '';
        if (text) {
            const result = JSON.parse(text) as SoraPromptResult;

            // Validate
            if (result.prompt && result.prompt.length > 10) {
                console.log('[AISoraPrompt] Generated:', result.prompt.substring(0, 100));
                return result;
            }
        }
    } catch (error) {
        console.error('[AI Sora Prompt] AI generation failed:', error);
    }

    // Fallback if parsing failed or validation failed
    return {
        prompt: input.action,
        negativePrompt: input.negativePrompt || "blurry, low quality, distorted",
        confidence: 0.0,
    };
}

/**
 * Inject style configuration into a base prompt for non-Sora models
 * Used as a simple fallback for models that don't use AI optimization
 */
export function injectStyleToPrompt(
    basePrompt: string,
    styleConfig?: {
        colorContext?: string | null;
        lightingContext?: string | null;
        textureContext?: string | null;
        cameraContext?: string | null;
        globalTone?: string | null;
    } | null,
    aspectRatio?: string | null,
    styleDetail?: string | null,
    panelParams?: {
        timeOfDay?: string | null;
        focalLength?: string | null;
        depthOfField?: string | null;
    } | null
): string {
    if (!styleConfig && !aspectRatio && !styleDetail && !panelParams) {
        return basePrompt;
    }

    const styleElements: string[] = [];

    // Add tone first as it sets the overall mood
    if (styleConfig?.globalTone) styleElements.push(styleConfig.globalTone);

    // Add visual style elements
    if (styleConfig?.colorContext) styleElements.push(styleConfig.colorContext);
    if (styleConfig?.lightingContext) styleElements.push(styleConfig.lightingContext);
    if (styleConfig?.textureContext) styleElements.push(styleConfig.textureContext);
    if (styleConfig?.cameraContext) styleElements.push(styleConfig.cameraContext);

    // Add panel-specific cinematic params
    if (panelParams) {
        const panelPrompt = getPanelCinematicPrompt({
            timeOfDay: panelParams.timeOfDay as TimeOfDay | undefined,
            focalLength: panelParams.focalLength as FocalLength | undefined,
            depthOfField: panelParams.depthOfField as DepthOfField | undefined,
        });
        if (panelPrompt) styleElements.push(panelPrompt);
    }

    // Add aspect ratio hint
    if (aspectRatio) styleElements.push(`${aspectRatio} composition`);

    // Add custom style detail
    if (styleDetail) styleElements.push(styleDetail);

    // Concatenate: base prompt + style elements
    if (styleElements.length === 0) return basePrompt;

    return `${basePrompt}, ${styleElements.join(', ')}`;
}

/**
 * Fallback prompt generation without AI
 */
function generateFallbackPrompt(input: SoraPromptInput): SoraPromptResult {
    const parts: string[] = [];

    // Action - try to make it more dynamic
    if (input.action) {
        // Convert Chinese to a more motion-focused description
        parts.push(input.action);
    }

    // Camera motion
    const cameraMotions: Record<string, string> = {
        'pan-left': 'camera pans slowly to the left',
        'pan-right': 'camera pans slowly to the right',
        'zoom-in': 'camera slowly zooms in',
        'zoom-out': 'camera slowly zooms out',
        'dolly-in': 'camera moves forward',
        'dolly-out': 'camera moves backward',
        'static': 'steady shot',
        'handheld': 'subtle handheld movement',
        'track': 'camera tracks the subject',
    };

    if (input.cameraMotion) {
        const motion = cameraMotions[input.cameraMotion.toLowerCase()];
        if (motion) {
            parts.push(motion);
        }
    }

    // Emotion
    const emotions: Record<string, string> = {
        'happy': 'bright and cheerful atmosphere',
        'sad': 'melancholic mood',
        'tense': 'suspenseful tension',
        'calm': 'peaceful atmosphere',
        'dramatic': 'dramatic intensity',
    };

    if (input.emotion) {
        const emotionDesc = emotions[input.emotion.toLowerCase()];
        if (emotionDesc) {
            parts.push(emotionDesc);
        }
    }

    // Add quality enhancers
    parts.push('smooth natural motion, cinematic quality');

    return {
        prompt: parts.join(', '),
        negativePrompt: 'blurry, distorted, watermark, text overlay, static image, jittery, low quality, morphing artifacts',
        confidence: 0.6,
    };
}

/**
 * Quick prompt enhancement without full AI call
 * Adds motion-specific keywords to existing prompts
 */
export function enhancePromptForMotion(originalPrompt: string): string {
    // Motion enhancement keywords
    const enhancements = [
        'smooth continuous motion',
        'natural movement',
        'cinematic camera work',
    ];

    // Check if prompt already has motion words
    const motionWords = ['moving', 'walking', 'running', 'turning', 'flying', 'flowing', 'dancing'];
    const hasMotion = motionWords.some(word => originalPrompt.toLowerCase().includes(word));

    if (!hasMotion) {
        // Add a subtle motion hint
        enhancements.unshift('subtle movement');
    }

    return `${originalPrompt}, ${enhancements.join(', ')}`;
}
