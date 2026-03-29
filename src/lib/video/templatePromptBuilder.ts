/**
 * Template-based Prompt Builder for Standard Video Models
 * 
 * Uses unified template engine to generate prompts for standard video models
 * (Runway, Kling, Seedance, Wan, etc.) using config/standard-templates.yaml
 */

import { getStandardTemplatesConfig } from '@/lib/config/server';
import { resolveTemplate } from './templateEngine';
import { getFormatter } from './formatters';
import type { VideoPromptInput } from './promptTypes';
import { getStrictNegativePrompt } from '@/lib/ai/prompts';

/**
 * Build a standard video prompt using template system
 * For standard video models like Seedance, Runway, Kling, etc.
 */
export function buildStandardVideoPrompt(input: VideoPromptInput): {
    prompt: string;
    negativePrompt: string;
    confidence: number;
} {
    // Get template from config
    const config = getStandardTemplatesConfig();
    const templateString = config.templates['default'] || '';

    if (!templateString) {
        console.warn('[TemplatePromptBuilder] No template found in standard-templates.yaml, using fallback');
        // Fallback: simple concatenation
        const parts: string[] = [];
        if (input.action) parts.push(input.action);
        if (input.characterContext) parts.push(`featuring ${input.characterContext}`);
        if (input.settingContext) parts.push(`in ${input.settingContext}`);
        return {
            prompt: parts.join(', ') + ', high quality, smooth motion, cinematic',
            negativePrompt: `blurry, low quality, distorted, bad anatomy, deformed, ${getStrictNegativePrompt()}`,
            confidence: 0.5,
        };
    }

    // Resolve template using unified engine
    const resolved = resolveTemplate(templateString, input);

    // Use compact formatter for standard models (converts to single line)
    const formatter = getFormatter('standard');
    const prompt = formatter.format(resolved, input);

    // Build negative prompt
    const defaultNegative = `blurry, low quality, distorted, bad anatomy, deformed, ${getStrictNegativePrompt()}`;
    const userNegative = input.negativePrompt || '';
    const negatives = [defaultNegative, userNegative].filter(Boolean);
    const negativePrompt = [...new Set(negatives.join(', ').split(',').map(s => s.trim()).filter(Boolean))].join(', ');

    return {
        prompt: prompt.trim(),
        negativePrompt,
        confidence: 0.9, // Template-based, high confidence
    };
}
