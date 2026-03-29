/**
 * Unified Template Engine
 * 
 * Shared template parsing engine for all video prompt generation.
 * Supports ${field}, ${field|default}, and nested field access.
 */

import type { VideoPromptInput } from './promptTypes';

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Format undefined/null to default or empty
 */
export function fmt(val: unknown, fallback: string = ""): string {
    if (val === null || val === undefined) return fallback;
    const strVal = String(val);
    return strVal.trim().length > 0 ? strVal : fallback;
}

/**
 * Get nested value from object by path (e.g., "styleConfig.colorContext")
 */
export function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
    const parts = path.split('.');
    let current: unknown = obj;
    for (const part of parts) {
        if (current == null || typeof current !== 'object') return null;
        current = (current as Record<string, unknown>)[part];
    }
    return current;
}

/**
 * Extract structured fields from enrichmentContext
 */
export function extractEnrichmentFields(enrichment: Record<string, unknown> | null): {
    visualDetails?: string;
    atmosphere?: string;
    lighting?: string;
    mood?: string;
    texture?: string;
} {
    if (!enrichment || typeof enrichment !== 'object') {
        return {};
    }

    return {
        visualDetails: typeof enrichment.visualDetails === 'string' ? enrichment.visualDetails : undefined,
        atmosphere: typeof enrichment.atmosphere === 'string' ? enrichment.atmosphere : undefined,
        lighting: typeof enrichment.lighting === 'string' ? enrichment.lighting : undefined,
        mood: typeof enrichment.mood === 'string' ? enrichment.mood : undefined,
        texture: typeof enrichment.texture === 'string' ? enrichment.texture : undefined,
    };
}

/**
 * Calculate time segments based on duration
 */
export function calculateTimeSegments(duration: number | undefined): string[] {
    if (!duration || duration <= 0) {
        return ['[0s-2s]', '[2s-5s]'];
    }

    const segments: string[] = [];
    if (duration <= 4) {
        segments.push('[0s-2s]', '[2s-4s]');
    } else if (duration <= 8) {
        segments.push('[0s-2s]', '[2s-4s]', '[4s-6s]', '[6s-8s]');
    } else if (duration <= 12) {
        segments.push('[0s-2s]', '[2s-4s]', '[4s-6s]', '[6s-8s]', '[8s-10s]', '[10s-12s]');
    } else {
        // For longer videos, use 2-second segments
        for (let i = 0; i < Math.min(duration, 20); i += 2) {
            const end = Math.min(i + 2, duration);
            segments.push(`[${i}s-${end}s]`);
        }
    }
    return segments;
}

// =============================================================================
// Template Resolution
// =============================================================================

/**
 * Resolve template string with field placeholders
 * Supports:
 * - ${field} - simple field
 * - ${field|default} - field with default value
 * - ${styleConfig.colorContext|default} - nested field with default
 * - ${field|prefix ${field} suffix} - default with nested field reference
 * - ${enrichment.visualDetails} - extract from enrichmentContext object
 * - ${timeSegments} - calculate time segments from duration
 */
export function resolveTemplate(template: string, input: VideoPromptInput): string {
    let result = "";
    let i = 0;

    while (i < template.length) {
        if (template[i] === '$' && template[i + 1] === '{') {
            // Found start of placeholder
            const start = i;
            i += 2;
            let braceDepth = 1;
            const contentStart = i;

            while (i < template.length && braceDepth > 0) {
                if (template[i] === '{') braceDepth++;
                else if (template[i] === '}') braceDepth--;
                i++;
            }

            if (braceDepth === 0) {
                // Found balanced closing brace
                const content = template.substring(contentStart, i - 1);

                // Parse field|default
                // We need to respect nested pipes, so we only split on the first pipe at depth 0 relative to content
                let separatorIndex = -1;
                let innerDepth = 0;
                for (let j = 0; j < content.length; j++) {
                    if (content[j] === '{') innerDepth++;
                    else if (content[j] === '}') innerDepth--;
                    else if (content[j] === '|' && innerDepth === 0) {
                        separatorIndex = j;
                        break;
                    }
                }

                const fieldPath = separatorIndex !== -1 ? content.substring(0, separatorIndex).trim() : content.trim();
                let defaultValue = separatorIndex !== -1 ? content.substring(separatorIndex + 1).trim() : "";

                // Recursively resolve defaults if they contain placeholders
                if (defaultValue.includes('${')) {
                    defaultValue = resolveTemplate(defaultValue, input);
                }

                // Get value
                let value: unknown;

                // Handle special fields
                if (fieldPath.startsWith('enrichment.')) {
                    const enrichmentField = fieldPath.replace('enrichment.', '');
                    const enrichmentFields = extractEnrichmentFields(input.enrichmentContext as Record<string, unknown> | null);
                    value = enrichmentFields[enrichmentField as keyof typeof enrichmentFields];
                } else if (fieldPath === 'timeSegments') {
                    const segments = calculateTimeSegments(input.duration);
                    value = segments.join(', ');
                } else if (fieldPath === 'enrichmentContext') {
                    // Convert enrichment object to string representation
                    if (input.enrichmentContext) {
                        const enrichmentFields = extractEnrichmentFields(input.enrichmentContext);
                        const parts: string[] = [];
                        if (enrichmentFields.visualDetails) parts.push(enrichmentFields.visualDetails);
                        if (enrichmentFields.atmosphere) parts.push(enrichmentFields.atmosphere);
                        if (enrichmentFields.lighting) parts.push(enrichmentFields.lighting);
                        if (enrichmentFields.mood) parts.push(enrichmentFields.mood);
                        if (enrichmentFields.texture) parts.push(enrichmentFields.texture);
                        value = parts.length > 0 ? parts.join(', ') : null;
                    } else {
                        value = null;
                    }
                } else if (fieldPath.includes('.')) {
                    value = getNestedValue(input as unknown as Record<string, unknown>, fieldPath);
                } else {
                    value = (input as unknown as Record<string, unknown>)[fieldPath];
                }

                // convert to string safely
                const strValue = fmt(value, "");
                const hasValue = strValue.length > 0;

                // HEURISTIC: Wrapper Pattern
                // If default value contains the resolved value of the field (or the field placeholder), 
                // we treat it as a "Wrapper" pattern: Use default ONLY if value exists.
                const originalDefault = separatorIndex !== -1 ? content.substring(separatorIndex + 1).trim() : "";
                const isWrapperPattern = originalDefault.includes(`\${${fieldPath}}`);

                if (isWrapperPattern) {
                    // Pattern: ${field|Prefix ${field} Suffix}
                    // If field has value -> Use Resolved Default (which contains the value)
                    // If field missing -> Return "" (Ignore default)
                    result += hasValue ? defaultValue : "";
                } else {
                    // Pattern: ${field|Fallback}
                    // If field has value -> Use Value
                    // If field missing -> Use Default
                    result += hasValue ? strValue : defaultValue;
                }
            } else {
                // Unclosed brace, treat as literal
                result += template.substring(start, i);
            }
        } else {
            result += template[i];
            i++;
        }
    }

    return result;
}

/**
 * Post-process template result to clean up empty lines and formatting
 */
export function postProcessTemplate(result: string): string {
    // Post-processing: cleanup empty lines
    const lines = result.split('\n');
    const cleanedLines = lines.filter(line => {
        const trimmed = line.trim();
        if (!trimmed) return false;
        if (/^[A-Za-z\s]+:\s*$/.test(trimmed)) return false;
        // Also filter lines that became just punctuation due to empty insertions (e.g. ", " or "()")
        if (/^[,.\s]+$/.test(trimmed)) return false;
        return true;
    });

    return cleanedLines.join('\n');
}
