/**
 * Character Forms Utilities
 * 
 * Centralized utilities for working with character forms (multiple visual appearances per character).
 * This module provides functions for parsing constraints, selecting forms, and building form data.
 */

import type { Character, CharacterForm } from "@/types/episode";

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
    defaultForm?: CharacterForm | null;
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
    // Priority 1: Use the explicit default form relation
    if (character.defaultForm) {
        return character.defaultForm;
    }

    // Priority 2: Fallback to first form if available
    if (character.forms && character.forms.length > 0) {
        return character.forms[0];
    }

    return null;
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
 * 4. Default form confirmed portrait image (fallback)
 * 5. Default form confirmed image (any type) (fallback)
 * 6. Default form image (any) (fallback)
 * 
 * @param character - Character with forms and reference images
 * @param formName - Optional form name to use
 * @returns Best image result with metadata
 */
export function selectCharacterReferenceImage(
    character: CharacterWithForms,
    formName?: string | null
): FormImageResult {
    const getFormBestImageUrl = (form: CharacterForm): string | null => {
        return form.faceSheetImageUrl ||
            form.threeViewImageUrl ||
            form.actionPoseImageUrl ||
            form.outfitDesignImageUrl ||
            form.itemDesignImageUrl ||
            null;
    };

    // Try form-specific images first
    if (formName) {
        const form = findCharacterForm(character, formName);
        if (form) {
            const imageUrl = getFormBestImageUrl(form);
            if (imageUrl) {
                return {
                    imageUrl,
                    formName: form.name,
                    label: `${character.name} (${form.name})`,
                };
            }
        }
    }

    // Fallback to default form images (formerly character-level images)
    // We check defaultForm first, or if not populated, we try to find the default form in forms array
    const defaultForm = character.defaultForm || getDefaultForm(character);

    if (defaultForm) {
        const imageUrl = getFormBestImageUrl(defaultForm);
        if (imageUrl) {
            return {
                imageUrl,
            };
        }
    }

    return {
        imageUrl: null,
    };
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
    formImages: Array<{ data: string; type: string; label?: string }>,
    fallbackImages: Array<{ data: string; type: string; label?: string }>
): {
    name: string;
    appearance: string;
    clothing: string;
    colors: string;
    referenceImages: Array<{ data: string; type: string; label?: string }>;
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
    referenceImages: Array<{ data: string; type: string; label?: string }>;
}>> {
    // Helper to load images from direct fields
    const loadFormImages = async (form: any): Promise<Array<{ data: string; type: string; label?: string }>> => {
        if (!form) return [];

        const images: Array<{ data: string; type: string; label?: string }> = [];
        const imageFieldMap: { field: string | null | undefined; type: string; label: string }[] = [
            { field: form.threeViewImageUrl, type: "three_view", label: "three-view" },
            { field: form.faceSheetImageUrl, type: "sheet", label: "face sheet" },
            { field: form.itemDesignImageUrl, type: "item_design", label: "items" },
            { field: form.actionPoseImageUrl, type: "action_pose", label: "action" },
            { field: form.outfitDesignImageUrl, type: "outfit_design", label: "outfit" },
        ];

        for (const { field: imageUrl, type, label } of imageFieldMap) {
            if (imageUrl) {
                const data = await loadImageAsBase64(imageUrl);
                if (data) {
                    images.push({ data, type, label });
                }
            }
        }
        return images;
    };

    // Build character-level/default images first (as fallback)
    const defaultForm = character.defaultForm || getDefaultForm(character);
    const charImages = await loadFormImages(defaultForm);

    // Build forms data
    const formsData: Array<{
        name: string;
        appearance: string;
        clothing: string;
        colors: string;
        referenceImages: Array<{ data: string; type: string; label?: string }>;
    }> = [];

    if (character.forms && character.forms.length > 0) {
        for (const form of character.forms) {
            const formImages = await loadFormImages(form as CharacterWithForms["defaultForm"]);
            // Use form images if available, otherwise fallback to character-level
            formsData.push(buildFormData(form, formImages, charImages));
        }
    }

    return formsData;
}
