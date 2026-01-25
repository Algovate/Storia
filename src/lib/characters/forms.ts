/**
 * Character Forms Utilities
 * 
 * Centralized utilities for working with character forms (multiple visual appearances per character).
 * This module provides functions for parsing constraints, selecting forms, and building form data.
 */

import type { Character, CharacterForm, CharacterFormReferenceImage } from "@/types/episode";
import type { ReferenceImage } from "@prisma/client";

// ============================================================================
// Types
// ============================================================================

/**
 * Character constraints parsed from panel.characterConstraints JSON
 */
export interface CharacterConstraints {
    includeOnly?: string[];
    exclude?: string[];
    characterReferenceId?: string; // For manual character selection
    // Character form mappings: characterName -> formName
    characterForms?: {
        [characterName: string]: string;
    };
}

/**
 * Character with forms (from database query)
 * More flexible type that accepts Prisma Character types with forms
 */
export type CharacterWithForms = {
    id: string;
    name: string;
    forms?: CharacterForm[];
    referenceImages?: ReferenceImage[] | Array<{
        id: string;
        imageUrl: string;
        thumbnailUrl: string | null;
        imageType: string;
        isConfirmed: boolean;
        [key: string]: any;
    }>;
    [key: string]: any; // Allow other character properties
};

/**
 * Form reference image selection result
 */
export interface FormImageResult {
    imageUrl: string | null;
    formName?: string;
    label?: string;
}

// ============================================================================
// Constraint Parsing
// ============================================================================

/**
 * Parse character constraints from panel.characterConstraints JSON string
 * 
 * @param characterConstraints - JSON string from panel.characterConstraints
 * @returns Parsed constraints object, or null if parsing fails
 */
export function parseCharacterConstraints(
    characterConstraints: string | null | undefined
): CharacterConstraints | null {
    if (!characterConstraints) {
        return null;
    }

    try {
        const parsed = JSON.parse(characterConstraints);
        return parsed as CharacterConstraints;
    } catch {
        return null;
    }
}

/**
 * Extract character forms mapping from character constraints
 * 
 * @param characterConstraints - Parsed character constraints
 * @returns Character forms mapping (characterName -> formName), or null if not present
 */
export function extractCharacterForms(
    characterConstraints: CharacterConstraints | null
): { [characterName: string]: string } | null {
    if (!characterConstraints?.characterForms) {
        return null;
    }

    if (typeof characterConstraints.characterForms === "object") {
        return characterConstraints.characterForms;
    }

    return null;
}

/**
 * Parse character forms mapping directly from panel.characterConstraints JSON string
 * 
 * @param characterConstraints - JSON string from panel.characterConstraints
 * @returns Character forms mapping (characterName -> formName), or null if not present
 */
export function parseCharacterForms(
    characterConstraints: string | null | undefined
): { [characterName: string]: string } | null {
    const constraints = parseCharacterConstraints(characterConstraints);
    return extractCharacterForms(constraints);
}

// ============================================================================
// Form Selection
// ============================================================================

/**
 * Find a character form by name
 * 
 * @param character - Character with forms
 * @param formName - Name of the form to find
 * @returns The form if found, null otherwise
 */
export function findCharacterForm(
    character: CharacterWithForms,
    formName: string | null | undefined
): CharacterForm | null {
    if (!formName || !character.forms || character.forms.length === 0) {
        return null;
    }

    return character.forms.find(f => f.name === formName) || null;
}

/**
 * Get the default form for a character
 * 
 * @param character - Character with forms
 * @returns The default form, or null if no forms exist
 */
export function getDefaultForm(character: CharacterWithForms): CharacterForm | null {
    if (!character.forms || character.forms.length === 0) {
        return null;
    }

    return character.forms.find(f => f.isDefault) || character.forms[0] || null;
}

// ============================================================================
// Reference Image Selection
// ============================================================================

/**
 * Select the best reference image for a character, considering form-specific images
 * 
 * Priority:
 * 1. Form-specific confirmed portrait image
 * 2. Form-specific confirmed image (any type)
 * 3. Form-specific image (any)
 * 4. Character-level confirmed portrait image
 * 5. Character-level confirmed image (any type)
 * 6. Character-level image (any)
 * 
 * @param character - Character with forms and reference images
 * @param formName - Optional form name to use
 * @returns Best image result with metadata
 */
export function selectCharacterReferenceImage(
    character: CharacterWithForms,
    formName?: string | null
): FormImageResult {
    // Try form-specific images first
    if (formName) {
        const form = findCharacterForm(character, formName);
        if (form?.referenceImages && form.referenceImages.length > 0) {
            const formImage = selectBestImage(form.referenceImages);
            if (formImage) {
                return {
                    imageUrl: formImage.imageUrl,
                    formName: form.name,
                    label: `${character.name} (${form.name})`,
                };
            }
        }
    }

    // Fallback to character-level images
    if (character.referenceImages && character.referenceImages.length > 0) {
        const charImage = selectBestImage(character.referenceImages);
        if (charImage) {
            return {
                imageUrl: charImage.imageUrl,
            };
        }
    }

    return {
        imageUrl: null,
    };
}

/**
 * Select the best image from an array of reference images
 * Priority: confirmed portrait > confirmed any > any
 */
function selectBestImage(
    images: Array<{ imageUrl: string; isConfirmed?: boolean; imageType?: string }>
): { imageUrl: string } | null {
    if (images.length === 0) {
        return null;
    }

    // Priority 1: Confirmed portrait
    const confirmedPortrait = images.find(
        img => img.isConfirmed && img.imageType === "portrait"
    );
    if (confirmedPortrait) {
        return { imageUrl: confirmedPortrait.imageUrl };
    }

    // Priority 2: Confirmed any
    const confirmedAny = images.find(img => img.isConfirmed);
    if (confirmedAny) {
        return { imageUrl: confirmedAny.imageUrl };
    }

    // Priority 3: Any image
    return { imageUrl: images[0].imageUrl };
}

// ============================================================================
// Form Data Building
// ============================================================================

/**
 * Build form data structure for image generation
 * 
 * @param form - Character form
 * @param formImages - Form reference images (base64 encoded)
 * @param fallbackImages - Fallback character-level images (base64 encoded)
 * @returns Form data structure
 */
export function buildFormData(
    form: CharacterForm,
    formImages: Array<{ data: string; type: string }>,
    fallbackImages: Array<{ data: string; type: string }>
): {
    name: string;
    appearance: string;
    clothing: string;
    colors: string;
    referenceImages: Array<{ data: string; type: string }>;
} {
    return {
        name: form.name,
        appearance: form.appearance,
        clothing: form.clothing,
        colors: form.colors,
        referenceImages: formImages.length > 0 ? formImages : fallbackImages,
    };
}

/**
 * Get all forms data for a character, ready for image generation
 * 
 * @param character - Character with forms
 * @param loadImageAsBase64 - Function to load images as base64
 * @returns Array of form data structures
 */
export async function buildAllFormsData(
    character: CharacterWithForms,
    loadImageAsBase64: (url: string) => Promise<string | null>
): Promise<Array<{
    name: string;
    appearance: string;
    clothing: string;
    colors: string;
    referenceImages: Array<{ data: string; type: string }>;
}>> {
    // Build character-level images first (as fallback)
    const charImages: Array<{ data: string; type: string }> = [];
    if (character.referenceImages) {
        for (const img of character.referenceImages) {
            if (img.isConfirmed && img.imageUrl) {
                const data = await loadImageAsBase64(img.imageUrl);
                if (data) {
                    charImages.push({
                        data,
                        type: img.imageType || "sheet",
                    });
                }
            }
        }
    }

    // Build forms data
    const formsData: Array<{
        name: string;
        appearance: string;
        clothing: string;
        colors: string;
        referenceImages: Array<{ data: string; type: string }>;
    }> = [];

    if (character.forms && character.forms.length > 0) {
        for (const form of character.forms) {
            const formImages: Array<{ data: string; type: string }> = [];

            if (form.referenceImages && form.referenceImages.length > 0) {
                for (const img of form.referenceImages) {
                    if (img.isConfirmed && img.imageUrl) {
                        const data = await loadImageAsBase64(img.imageUrl);
                        if (data) {
                            formImages.push({
                                data,
                                type: img.imageType || "sheet",
                            });
                        }
                    }
                }
            }

            // Use form images if available, otherwise fallback to character-level
            formsData.push(buildFormData(form, formImages, charImages));
        }
    }

    return formsData;
}
