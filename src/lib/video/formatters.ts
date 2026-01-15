/**
 * Prompt Formatters
 * 
 * Formatting strategies for different video model prompt output formats.
 * - StructuredFormatter: Multi-line structured format (Sora models)
 * - CompactFormatter: Single-line continuous format (standard models)
 */

import type { SoraPromptInput } from './aiSoraPrompt';

// =============================================================================
// Formatter Interface
// =============================================================================

export interface PromptFormatter {
    /**
     * Format the template result into the final prompt string
     */
    format(templateResult: string, input: SoraPromptInput): string;
}

// =============================================================================
// Structured Formatter (Sora Models)
// =============================================================================

/**
 * Structured formatter for Sora models
 * Preserves multi-line format with field labels
 */
export class StructuredFormatter implements PromptFormatter {
    format(templateResult: string, _input: SoraPromptInput): string {
        // For Sora, we keep the structured multi-line format
        // Just clean up empty lines
        return templateResult
            .split('\n')
            .filter(line => line.trim().length > 0)
            .join('\n')
            .trim();
    }
}

// =============================================================================
// Compact Formatter (Standard Models)
// =============================================================================

/**
 * Compact formatter for standard video models
 * Converts multi-line template to single-line continuous format
 */
export class CompactFormatter implements PromptFormatter {
    format(templateResult: string, _input: SoraPromptInput): string {
        // Convert multi-line to single line
        // Replace newlines with commas, clean up multiple spaces
        return templateResult
            .split('\n')
            .map(line => line.trim())
            .filter(line => line.length > 0)
            .join(', ')
            .replace(/\s+/g, ' ')
            .replace(/,\s*,/g, ',') // Remove duplicate commas
            .replace(/^,\s*/, '') // Remove leading comma
            .replace(/,\s*$/, '') // Remove trailing comma
            .trim();
    }
}

// =============================================================================
// Formatter Factory
// =============================================================================

/**
 * Get the appropriate formatter for a model family
 */
export function getFormatter(modelFamily: string): PromptFormatter {
    // Sora models use structured format
    if (modelFamily === 'sora2' || modelFamily === 'sora2-pro') {
        return new StructuredFormatter();
    }
    
    // All other models use compact format
    return new CompactFormatter();
}