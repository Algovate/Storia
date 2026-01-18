/**
 * Utility functions for mapping between Sora template styles and filenames
 */

/**
 * Maps Sora style key to template filename
 */
const STYLE_TO_FILE_MAP: Record<string, string> = {
    'PRODUCT_MACRO': 'sora-product-macro.yaml',
    'ABSTRACT_DYNAMIC': 'sora-abstract-dynamic.yaml',
    'NARRATIVE_CINEMA': 'sora-narrative-cinema.yaml',
    'VINTAGE_REALISM': 'sora-vintage-realism.yaml',
    'WORLD_ENVIRONMENT': 'sora-world-environment.yaml',
};

/**
 * Get template filename from style key
 * @param styleKey Sora style key (e.g., 'NARRATIVE_CINEMA')
 * @returns Template filename (e.g., 'sora-narrative-cinema.yaml') or null if not found
 */
export function getSoraTemplateFileName(styleKey: string | null | undefined): string | null {
    if (!styleKey) {
        // Default to NARRATIVE_CINEMA if not specified
        return STYLE_TO_FILE_MAP['NARRATIVE_CINEMA'] || null;
    }
    return STYLE_TO_FILE_MAP[styleKey] || null;
}
