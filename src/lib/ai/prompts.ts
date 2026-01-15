/**
 * Shared AI Prompt Constants
 * 
 * Centralized prompt definitions to ensure consistency across all AI generation types.
 */

/**
 * STRICT Negative prompt to prevent text generation.
 * Includes keywords for text, watermarks, UI elements, and bad quality.
 */
import { getAIConfig } from "@/lib/config/loader";

/**
 * STRICT Negative prompt to prevent text generation.
 * Includes keywords for text, watermarks, UI elements, and bad quality.
 */
export function getStrictNegativePrompt(): string {
    return getAIConfig().image_generation.prompts.strict_negative;
}

/**
 * Instruction to be added to positive prompts to reinforce no-text requirement
 */
export function getStrictNoTextInstruction(): string {
    return getAIConfig().image_generation.prompts.strict_instruction;
}
