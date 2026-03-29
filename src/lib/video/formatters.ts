/**
 * Prompt formatters for video generation.
 */

import type { VideoPromptInput } from "./promptTypes";

export interface PromptFormatter {
    format(templateResult: string, input: VideoPromptInput): string;
}

/**
 * Compact formatter for standard video models.
 * Converts multi-line template output into a single-line prompt.
 */
export class CompactFormatter implements PromptFormatter {
    format(templateResult: string): string {
        return templateResult
            .split("\n")
            .map((line) => line.trim())
            .filter((line) => line.length > 0)
            .join(", ")
            .replace(/\s+/g, " ")
            .replace(/,\s*,/g, ",")
            .replace(/^,\s*/, "")
            .replace(/,\s*$/, "")
            .trim();
    }
}

export function getFormatter(_modelFamily: string): PromptFormatter {
    return new CompactFormatter();
}
