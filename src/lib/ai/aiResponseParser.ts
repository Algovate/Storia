/**
 * AI Response Parser Utilities
 * Shared utilities for parsing AI responses (JSON extraction, validation, etc.)
 */

/**
 * Check if a JSON string appears to be complete (has matching braces/brackets)
 */
function isJsonComplete(jsonStr: string): boolean {
    let braceCount = 0;
    let bracketCount = 0;
    let inString = false;
    let escapeNext = false;
    
    for (let i = 0; i < jsonStr.length; i++) {
        const char = jsonStr[i];
        
        if (escapeNext) {
            escapeNext = false;
            continue;
        }
        
        if (char === '\\') {
            escapeNext = true;
            continue;
        }
        
        if (char === '"' && !escapeNext) {
            inString = !inString;
            continue;
        }
        
        if (inString) continue;
        
        if (char === '{') braceCount++;
        else if (char === '}') braceCount--;
        else if (char === '[') bracketCount++;
        else if (char === ']') bracketCount--;
    }
    
    return braceCount === 0 && bracketCount === 0;
}

/**
 * Extract and parse JSON from AI response text
 * Handles cases where response might contain markdown code blocks or extra text
 * Detects and reports truncated JSON responses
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
        // Check if JSON appears incomplete (truncated)
        const trimmedText = text.trim();
        if (!isJsonComplete(trimmedText)) {
            // JSON appears truncated - try to extract what we can, but log a warning
            console.warn("[parseAIResponse] JSON appears truncated (unmatched braces/brackets)", {
                textLength: text.length,
                textPreview: text.substring(0, 500),
            });
        }
        
        // Fallback: try to extract JSON from text (handles markdown code blocks)
        const jsonMatch = text.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
        if (jsonMatch) {
            const extractedJson = jsonMatch[0];
            
            // Check if extracted JSON is complete
            if (!isJsonComplete(extractedJson)) {
                console.warn("[parseAIResponse] Extracted JSON appears truncated", {
                    extractedLength: extractedJson.length,
                    extractedPreview: extractedJson.substring(0, 500),
                });
            }
            
            try {
                const parsed = JSON.parse(extractedJson);
                if (validator && !validator(parsed)) {
                    return defaultValue;
                }
                return parsed as T;
            } catch (extractError) {
                // Parse failed - this might be due to truncation
                const errorMessage = extractError instanceof Error ? extractError.message : String(extractError);
                if (errorMessage.includes("Unexpected end") || errorMessage.includes("end of data")) {
                    console.error("[parseAIResponse] JSON parsing failed - likely truncated response", {
                        error: errorMessage,
                        extractedLength: extractedJson.length,
                        extractedPreview: extractedJson.substring(0, 500),
                    });
                }
                // Return default value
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
    if (typeof value !== 'number' || Number.isNaN(value)) {
        return false;
    }
    if (min !== undefined && value < min) return false;
    if (max !== undefined && value > max) return false;
    return true;
}

