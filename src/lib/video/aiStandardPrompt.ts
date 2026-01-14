/**
 * AI Standard Video Prompt Builder
 * 
 * Uses Gemini AI to generate optimized prompts for standard video models 
 * (Runway, Kling, Seedance, Wan, etc.) which prefer a concise structure:
 * Subject + Action + Environment + Lighting + Camera + Style.
 * 
 * Unlike Sora, this does NOT use time-segmentation or complex unique syntax.
 */

import { unifiedAI as genAI } from '@/lib/ai/unifiedClient';
import { buildContentArray } from '@/lib/geminiConfig';
import { getEffectiveModel } from '@/lib/config/server';
import { getPanelCinematicPrompt, type TimeOfDay, type FocalLength, type DepthOfField } from '@/types/cinematic';

// Reuse input interface from Sora prompt for compatibility
import type { SoraPromptInput, SoraPromptResult } from './aiSoraPrompt';

/**
 * Generate an optimized prompt for Standard Video Models using AI
 */
export async function generateStandardVideoPromptWithAI(
    input: SoraPromptInput
): Promise<SoraPromptResult> {
    const enrichmentStr = input.enrichmentContext
        ? JSON.stringify(input.enrichmentContext, null, 2)
        : "None";

    const systemPrompt = `You are an expert video prompt engineer for AI Video Models (like Runway Gen-3, Kling, Haiper, Doubao).

Your task is to transform a static scene description into a high-quality, dense video prompt.
The structure should be flow-based and descriptive, focusing on visual fidelity.

STRUCTURE:
[Main Subject & Action], [Environment & Background], [Lighting & Atmosphere], [Camera Movement], [Style & Quality Keywords]

GLOBAL PREFERENCES (Inject these naturally):
${input.styleConfig?.globalTone ? `Tone: ${input.styleConfig.globalTone}` : ""}
${input.styleConfig?.colorContext ? `Color Palette: ${input.styleConfig.colorContext}` : ""}
${input.styleConfig?.lightingContext ? `Lighting Style: ${input.styleConfig.lightingContext}` : ""}
${input.styleConfig?.textureContext ? `Texture/Film: ${input.styleConfig.textureContext}` : ""}
${input.styleConfig?.cameraContext ? `Camera Language: ${input.styleConfig.cameraContext}` : ""}
${input.aspectRatio ? `Aspect Ratio: ${input.aspectRatio}` : ""}
${input.styleDetail ? `Extra Style: ${input.styleDetail}` : ""}

INPUT CONTEXT:
Action: ${input.action}
Camera: ${input.cameraMotion || 'not specified'} (Upgrade to cinematic terms if simple)
Camera Angle: ${input.cameraType || 'medium shot'}
Emotion: ${input.emotion || 'neutral'}
Character Context: ${input.characterContext || 'None'}
Setting Context: ${input.settingContext || 'None'}
Previous Context: ${input.previousShotContext || 'None'}
Enriched Details: ${enrichmentStr}

INSTRUCTIONS:
1. **Subject & Action**: Combine 'Action' with 'Character Context'. Make the movement descriptions precise (e.g. instead of "moving", use "striding", "gliding").
2. **Environment**: Combine 'Setting Context' with the scene details. Ensure the background feels alive.
3. **Visual Style**: If style params are missing, HALLUCINATE high-quality defaults (e.g. "cinematic lighting", "8k resolution", "sharp focus").
4. **Length**: Keep it dense but under 70 words if possible.
5. **No Time Codes**: Do NOT use [0-2s] format. Write as a continuous description.
6. **Negative Prompt**: MUST be a list of keywords only (e.g. "blurry, distorted"). Do NOT write sentences describing the opposite scene.

Generate a JSON response:
{
  "prompt": "The generated prompt string",
  "negativePrompt": "blurry, low quality, distorted, watermark, text, signature",
  "confidence": 1.0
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
            let result: SoraPromptResult;
            try {
                // Try simple parse
                result = JSON.parse(text) as SoraPromptResult;
            } catch (e) {
                // Try to extract JSON block
                const jsonMatch = text.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    result = JSON.parse(jsonMatch[0]) as SoraPromptResult;
                } else {
                    throw new Error("No JSON found");
                }
            }

            // Validate
            if (result.prompt && result.prompt.length > 5) {
                // Post-process negative prompt to prevent sentence-based hallucinations
                if (result.negativePrompt) {
                    // Check if it looks like a sentence (ends with period and has > 10 words) 
                    // OR if it describes "Peaceful scene" (common hallucination)
                    if ((result.negativePrompt.trim().endsWith('.') && result.negativePrompt.split(' ').length > 10) ||
                        result.negativePrompt.toLowerCase().includes("peaceful scene")) {
                        console.warn('[AIStandardPrompt] Detected malformed negative prompt, using default keywords.');
                        result.negativePrompt = "blurry, low quality, distorted, watermark, text, signature";
                    }
                }

                console.log('[AIStandardPrompt] Generated:', result.prompt.substring(0, 100));
                return {
                    ...result,
                    systemPrompt
                };
            }
        }
    } catch (error) {
        console.error('[AI Standard Prompt] AI generation failed:', error);
    }

    // Fallback if AI fails (same as simple builder but slightly robust)
    return {
        prompt: `${input.action}. ${input.settingContext || ''}. ${input.styleConfig?.globalTone || ''}`,
        negativePrompt: input.negativePrompt || "blurry, low quality, distorted",
        confidence: 0.5,
        systemPrompt
    };
}
