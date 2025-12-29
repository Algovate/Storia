/**
 * AI Response Parser Utilities
 * Shared utilities for parsing AI responses (JSON extraction, validation, etc.)
 */

/**
 * Extract and parse JSON from AI response text
 * Handles cases where response might contain markdown code blocks or extra text
 */
export function parseAIResponse<T>(
    text: string,
    defaultValue: T,
    validator?: (parsed: unknown) => parsed is T
): T {
    // Try direct parse first
    try {
        const parsed = JSON.parse(text);
        if (validator && !validator(parsed)) {
            return defaultValue;
        }
        return parsed as T;
    } catch {
        // Fallback: try to extract JSON from text (handles markdown code blocks)
        const jsonMatch = text.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
        if (jsonMatch) {
            try {
                const parsed = JSON.parse(jsonMatch[0]);
                if (validator && !validator(parsed)) {
                    return defaultValue;
                }
                return parsed as T;
            } catch {
                // Parse failed, return default
            }
        }
    }
    
    return defaultValue;
}

/**
 * Validate that a value is an array
 */
export function isArray(value: unknown): value is unknown[] {
    return Array.isArray(value);
}

/**
 * Validate that a value is an object (not null, not array)
 */
export function isObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Clamp a number between min and max
 */
export function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}

/**
 * Validate that a value is one of the allowed values
 */
export function isValidEnum<T extends string>(
    value: unknown,
    allowedValues: readonly T[]
): value is T {
    return typeof value === 'string' && allowedValues.includes(value as T);
}

/**
 * Validate that a value is a valid number in range
 */
export function isValidNumber(
    value: unknown,
    min?: number,
    max?: number
): value is number {
    if (typeof value !== 'number' || isNaN(value)) {
        return false;
    }
    if (min !== undefined && value < min) return false;
    if (max !== undefined && value > max) return false;
    return true;
}

