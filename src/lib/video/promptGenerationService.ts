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
import { getVideoModelInfo } from '@/lib/modelCapabilities/loader';
import { getSoraTemplateFileName } from './templateMapper';
import { verbose } from '@/lib/cli/utils/logger';

/**
 * Format model display string: id (name) to match models list format
 */
function formatModelDisplay(modelId: string, modelInfo: ReturnType<typeof getVideoModelInfo>): string {
    return `${modelInfo.modelId || modelId} (${modelInfo.name || modelId})`;
}

/**
 * Merge negative prompts from multiple sources, deduplicating values
 */
function mergeNegativePrompts(...prompts: (string | null | undefined)[]): string {
    const validPrompts = prompts.filter(Boolean) as string[];
    const allNegatives = validPrompts.flatMap(p => p.split(',').map(s => s.trim()).filter(Boolean));
    return [...new Set(allNegatives)].join(', ');
}

/**
 * Avoid conflicting camera instructions:
 * when shot timeline exists, per-phase cameraInfo should drive movement details.
 */
function suppressGlobalMovementLine(prompt: string, hasShotTimeline: boolean): string {
    if (!hasShotTimeline) return prompt;
    const withoutMovementLine = prompt
        .split('\n')
        .filter((line) => !line.trimStart().startsWith('Movement:'))
        .join('\n');
    return withoutMovementLine.replace(/\n{3,}/g, '\n\n').trim();
}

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
    const { model, ...inputContext } = options;

    // Get model capabilities and info to determine strategy
    const modelCaps = getVideoModelCapabilities(model);
    const modelInfo = getVideoModelInfo(model);
    const isSoraModel = ['sora2', 'sora2-pro'].includes(modelCaps.modelFamily);
    const modelDisplay = formatModelDisplay(model, modelInfo);

    const targetStyle = inputContext.targetStyle || 'NARRATIVE_CINEMA (default)';
    console.log(`[PromptGenerationService] Model: ${modelDisplay}, Family: ${modelCaps.modelFamily}, IsSora: ${isSoraModel}, TargetStyle: ${targetStyle}`);

    // Strategy 1: Sora Template Prompt (Sora Models)
    // Note: skipInference flag is now less relevant regarding cost, but we keep the logical branch
    if (isSoraModel) {
        try {
            // Determine template file from style
            const styleKey = inputContext.targetStyle || 'NARRATIVE_CINEMA';
            const templateFile = getSoraTemplateFileName(styleKey);
            const templatePath = templateFile ? `config/templates/${templateFile}` : null;
            
            // Log configuration source for verbose mode
            const configSourceParts: string[] = [];
            if (inputContext.targetStyle) {
                // Determine where the style came from (would need to pass this from caller)
                configSourceParts.push(`Style: ${styleKey}`);
            }
            if (templatePath) {
                configSourceParts.push(`Template: ${templatePath}`);
            }
            
            verbose(`[PromptGenerationService] Strategy: template-sora${configSourceParts.length > 0 ? ` (${configSourceParts.join(', ')})` : ''}`);
            
            // Generate Sora prompt (Note: aiSoraPrompt handles formatting, we just pass the raw inputs)
            const result = await generateSoraPrompt(inputContext);

            // Merge negative prompts from template result, panel-specific, and global contexts
            const mergedNegativePrompt = mergeNegativePrompts(
                result.negativePrompt,
                inputContext.negativePrompt,
                inputContext.globalNegativePrompt
            );

            console.log(`[PromptGenerationService] Successfully generated Sora prompt using style: ${inputContext.targetStyle || 'NARRATIVE_CINEMA'}`);
            verbose(`[PromptGenerationService] Generated prompt: ${result.prompt.length} chars, negative: ${mergedNegativePrompt.length} chars`);

            const prompt = suppressGlobalMovementLine(result.prompt, Boolean(inputContext.shotTimeline));

            return {
                prompt,
                negativePrompt: mergedNegativePrompt,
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
        console.log(`[PromptGenerationService] Model ${modelDisplay} is not a Sora model (family: ${modelCaps.modelFamily}), using standard template`);
        verbose(`[PromptGenerationService] Strategy: template-standard`);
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

    // Merge negative prompts from template result, panel-specific, and global contexts
    const mergedNegative = mergeNegativePrompts(
        standardResult.negativePrompt,
        inputContext.negativePrompt,
        inputContext.globalNegativePrompt
    );

    return {
        prompt: standardResult.prompt,
        negativePrompt: mergedNegative,
        confidence: standardResult.confidence,
        usedStrategy: 'template-standard'
    };
}
