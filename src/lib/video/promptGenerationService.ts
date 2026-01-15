/**
 * Video Prompt Generation Service
 * 
 * Unified service for generating optimized video prompts.
 * Automatically selects the best generation strategy (AI-enhanced vs Template-based)
 * based on the target model's capabilities and family.
 */

import { generateSoraPrompt, type SoraPromptInput } from './aiSoraPrompt';
import { buildStandardVideoPrompt } from './templatePromptBuilder';
import { getVideoModelCapabilities } from '@/lib/modelCapabilities';

export interface PromptGenerationOptions extends SoraPromptInput {
    // Shared options
    model: string;
    skipInference?: boolean;

    // Additional context that might be needed for standard builder
    globalNegativePrompt?: string | null;
}

export interface PromptGenerationResult {
    prompt: string;
    negativePrompt: string;
    confidence: number;
    usedStrategy: 'template-sora' | 'template-standard' | 'fallback';
    /** System prompt used for AI generation (for reproducibility, only available for AI-based strategies) */
    systemPrompt?: string;
}

/**
 * Generate an optimized video prompt based on the model capabilities
 */
export async function generateVideoPrompt(
    options: PromptGenerationOptions
): Promise<PromptGenerationResult> {
    const { model, skipInference, ...inputContext } = options;

    // Get model capabilities to determine strategy
    const modelCaps = getVideoModelCapabilities(model);
    const isSoraModel = ['sora2', 'sora2-pro'].includes(modelCaps.modelFamily);

    console.log(`[PromptGenerationService] Model: ${model}, Family: ${modelCaps.modelFamily}, IsSora: ${isSoraModel}, TargetStyle: ${inputContext.targetStyle || 'NARRATIVE_CINEMA (default)'}`);

    // Strategy 1: Sora Template Prompt (Sora Models)
    // Note: skipInference flag is now less relevant regarding cost, but we keep the logical branch
    if (isSoraModel) {
        try {
            // Merge global negative prompt into the context if needed
            // (Note: aiSoraPrompt handles formatting, we just pass the raw inputs)
            const result = await generateSoraPrompt(inputContext);

            console.log(`[PromptGenerationService] Successfully generated Sora prompt using style: ${inputContext.targetStyle || 'NARRATIVE_CINEMA'}`);
            console.log(`[PromptGenerationService] Generated prompt preview: ${result.prompt.substring(0, 200)}...`);

            return {
                prompt: result.prompt,
                negativePrompt: result.negativePrompt,
                confidence: result.confidence,
                usedStrategy: 'template-sora',
                systemPrompt: result.systemPrompt
            };
        } catch (error) {
            console.error('[PromptGenerationService] Sora prompt generation failed, falling back to template:', error);
            console.error('[PromptGenerationService] Error details:', error instanceof Error ? error.stack : String(error));
            // Fall through to template strategy
        }
    } else {
        console.log(`[PromptGenerationService] Model ${model} is not a Sora model (family: ${modelCaps.modelFamily}), using standard template`);
    }

    // Strategy 2: Template-Based Prompt (Standard Models or Fallback)
    // Convert SoraPromptInput to Standard Input format
    // They are very similar, but we ensure all fields are mapped correctly

    const standardResult = buildStandardVideoPrompt({
        action: inputContext.action,
        cameraMotion: inputContext.cameraMotion,
        cameraType: inputContext.cameraType,
        emotion: inputContext.emotion,
        rhythmTag: inputContext.rhythmTag,
        characterContext: inputContext.characterContext,
        settingContext: inputContext.settingContext,
        previousShotContext: inputContext.previousShotContext,
        enrichmentContext: inputContext.enrichmentContext,
        styleConfig: inputContext.styleConfig,
        aspectRatio: inputContext.aspectRatio,
        styleDetail: inputContext.styleDetail,
        timeOfDay: inputContext.timeOfDay,
        focalLength: inputContext.focalLength,

        depthOfField: inputContext.depthOfField
        // targetStyle is ignored by standard builder
    });

    // Handle Negative Prompt Merging for Standard Strategy
    // Template builder returns a default negative prompt, we should append the user's/global one
    const negatives = [
        standardResult.negativePrompt,
        inputContext.negativePrompt,
        // If there was a explicit global negative prompt passed in context (sometimes passed as separate arg in old code)
        // inputContext.negativePrompt usually contains the merged one in the caller, but let's be safe
    ].filter(Boolean);

    // Dedup and join
    const mergedNegative = [...new Set(negatives.join(', ').split(',').map(s => s.trim()).filter(Boolean))].join(', ');

    return {
        prompt: standardResult.prompt,
        negativePrompt: mergedNegative,
        confidence: standardResult.confidence,
        usedStrategy: 'template-standard'
    };
}
