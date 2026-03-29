/**
 * Video Prompt Generation Service
 * 
 * Unified service for generating optimized video prompts.
 * Uses the standard template builder for all supported video models.
 */

import { buildStandardVideoPrompt } from "./templatePromptBuilder";
import { getVideoModelInfo } from "@/lib/modelCapabilities/loader";
import type { VideoPromptInput } from "./promptTypes";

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

export interface PromptGenerationOptions extends VideoPromptInput {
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
    usedStrategy: "template-standard";
}

/**
 * Generate an optimized video prompt based on the model capabilities
 */
export async function generateVideoPrompt(
    options: PromptGenerationOptions
): Promise<PromptGenerationResult> {
    const { model, ...inputContext } = options;

    const modelInfo = getVideoModelInfo(model);
    const modelDisplay = formatModelDisplay(model, modelInfo);
    console.log(`[PromptGenerationService] Model: ${modelDisplay}, Strategy: template-standard`);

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

        depthOfField: inputContext.depthOfField,
    });

    // Merge negative prompts from template result, panel-specific, and global contexts
    const mergedNegative = mergeNegativePrompts(
        standardResult.negativePrompt,
        inputContext.negativePrompt,
        inputContext.globalNegativePrompt
    );

    const prompt = suppressGlobalMovementLine(standardResult.prompt, Boolean(inputContext.shotTimeline));

    return {
        prompt,
        negativePrompt: mergedNegative,
        confidence: standardResult.confidence,
        usedStrategy: "template-standard",
    };
}
