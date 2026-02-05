import type { SeriesCharacter, SeriesCharacterForm } from "@/types/episode";

/**
 * Get the display image from character forms
 * Priority: faceSheetImageUrl > threeViewImageUrl
 * 
 * @param forms - Array of character forms
 * @returns Image URL or null if no image available
 */
export function getCharacterDisplayImage(
    forms: SeriesCharacterForm[] | undefined
): string | null {
    if (!forms || forms.length === 0) {
        return null;
    }

    // Try default form first
    const defaultForm = forms.find(f => f.isDefault);
    if (defaultForm) {
        return defaultForm.faceSheetImageUrl || defaultForm.threeViewImageUrl || null;
    }

    // Fallback to first form
    const firstForm = forms[0];
    return firstForm.faceSheetImageUrl || firstForm.threeViewImageUrl || null;
}

/**
 * Get the thumbnail for a character (same logic as display image)
 * Alias for getCharacterDisplayImage for semantic clarity
 */
export function getCharacterThumbnail(
    character: SeriesCharacter
): string | null {
    return getCharacterDisplayImage(character.forms);
}

/**
 * Get the count of forms for a character
 */
export function getCharacterFormCount(
    character: SeriesCharacter
): number {
    return character.forms?.length || 0;
}
