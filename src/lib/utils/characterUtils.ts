import type { SeriesCharacter, Character } from "@/types/episode";

/**
 * Get the primary image URL from a character or series character
 * Priority: Face Sheet > Three View > Outfit Design > Action Pose > Item Design
 */
export function getCharacterImageUrl(character: Character | SeriesCharacter): string | null {
    // For SeriesCharacter
    if ('forms' in character && character.forms?.[0]) {
        const form = character.forms[0];
        return form.faceSheetImageUrl || form.threeViewImageUrl || null;
    }

    // For Character with defaultForm
    if ('defaultForm' in character && character.defaultForm) {
        const form = character.defaultForm;
        return form.faceSheetImageUrl || form.threeViewImageUrl
            || null;
    }

    return null;
}

/**
 * Check if a character has any displayable image
 */
export function hasCharacterImage(character: Character | SeriesCharacter): boolean {
    return getCharacterImageUrl(character) !== null;
}

/**
 * Get character description with fallback
 */
export function getCharacterDescription(character: Character | SeriesCharacter): string {
    if ('defaultForm' in character && character.defaultForm?.description) {
        return character.defaultForm.description;
    }
    if ('forms' in character && character.forms?.length && character.forms[0].description) {
        return character.forms[0].description || character.description || character.appearance || "暂无描述";
    }
    return character.description || character.appearance || "暂无描述";
}
