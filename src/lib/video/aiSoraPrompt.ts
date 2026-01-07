/**
 * AI Video Prompt Builder
 * 
 * Uses Gemini AI to generate optimized prompts specifically for Sora 2
 * video generation. The prompts focus on explicit motion and camera
 * movements that Sora can understand and execute.
 */

import { genAI, buildContentArray } from '../gemini';
import { getEffectiveModel } from '@/lib/config/server';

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
    /** Chain context for continuation chains */
    chainContext?: {
        isInChain: boolean;
        isChainHead: boolean;
        positionInChain: number;
        chainLength: number;
        progressRatio: number;
        chainHeadAction?: string | null;
    } | null;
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

    // Build chain context string for continuity
    let chainContextStr = "Not part of a chain";
    if (input.chainContext?.isInChain) {
        const { isChainHead, positionInChain, chainLength, progressRatio, chainHeadAction } = input.chainContext;
        if (isChainHead) {
            chainContextStr = `Chain HEAD (1/${chainLength}): This is the BEGINNING of a continuous action. The motion should start smoothly and set up for continuation.`;
        } else {
            const phase = progressRatio < 0.3 ? 'EARLY' : progressRatio < 0.7 ? 'MIDDLE' : 'FINAL';
            chainContextStr = `Chain member (${positionInChain + 1}/${chainLength}, ${phase} phase, ${Math.round(progressRatio * 100)}% progress): This shot CONTINUES from the previous. Motion should flow seamlessly.`;
            if (chainHeadAction) {
                chainContextStr += ` The overall action is: "${chainHeadAction}".`;
            }
        }
    }

    const systemPrompt = `You are an expert video director specializing in AI video generation with Sora 2.

Your task is to transform a static scene description into a highly detailed, cinematic video prompt.

STRUCTURED OUTPUT REQUIRED:
Do not just write a sentence. Use one of the following structures based on the content:

STYLE A (For Object/Food/Product):
"Subject Description... 
Visuals & Camera: Lens details, DOF, Frame Rate...
Lighting: Key, Fill, CCT...
Physics & Details: Texture, movement properties...
Shot Flow: [0-2s] Action A, [2-5s] Action B..."

STYLE B (For Artistic/Music/Montage):
"Core Concept...
Visual Style: Keywords...
Sequence:
CUT1 (0.0-2.0s): Description...
CUT2 (2.0-4.0s): Description...
..."

STYLE C (For Narrative/Character):
"Scene Setting...
Subject Action: Explicit movements (walking, turning)...
Camera Work: Tracking/Panning details...
Atmosphere: Lighting, weather, mood..."

IMPORTANT: 
- Sora needs EXPLICIT motion descriptions.
- Use professional terminology (f-stop, CCT, macro, parallax).
- Incorporate "Enriched Details" provided below.

Input scene: ${input.action}
Camera motion: ${input.cameraMotion || 'not specified'}
Camera type: ${input.cameraType || 'medium shot'}
Emotion: ${input.emotion || 'neutral'}
Pacing: ${input.rhythmTag || 'normal'}
Duration: ${input.duration || 5} seconds
Enriched Details (Use these if helpful):
${enrichmentStr}

Chain Context (IMPORTANT for continuity):
${chainContextStr}

Generate a JSON response:
{
  "prompt": "The full, structured prompt text",
  "negativePrompt": "Elements to avoid...",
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
        console.error('[AISoraPrompt] AI generation failed:', error);
    }

    // Fallback to rule-based prompt
    return generateFallbackPrompt(input);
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
