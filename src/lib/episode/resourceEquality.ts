/**
 * Shared equality helpers for episode resources (characters, scenes).
 * Used by useCharacters / useScenes to avoid unnecessary state updates when
 * initial data changes, while ensuring thumbnail-affecting fields (e.g. 母图)
 * trigger a sync.
 */

import type { Character, Scene } from "@/types/episode";

/** Latest reference image (by createdAt), used for equality and thumbnail. */
export function latestCharacterRefImage(
    char: Character
): { id: string; imageUrl?: string | null } | null {
    const imgs = char.referenceImages;
    if (!imgs?.length) return null;
    const sorted = [...imgs].sort(
        (x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime()
    );
    const latest = sorted[0];
    return latest
        ? { id: latest.id, imageUrl: latest.imageUrl ?? latest.thumbnailUrl }
        : null;
}

/**
 * Deep equality for characters. Includes referenceImages (母图) so new
 * thumbnails trigger a state sync.
 */
export function charactersEqual(a: Character[], b: Character[]): boolean {
    if (a.length !== b.length) return false;
    return a.every((charA, index) => {
        const charB = b[index];
        if (!charB || charA.id !== charB.id) return false;
        const hasConfirmedImageA =
            charA.referenceImages?.some((img) => img.isConfirmed) ?? false;
        const hasConfirmedImageB =
            charB.referenceImages?.some((img) => img.isConfirmed) ?? false;
        const latestA = latestCharacterRefImage(charA);
        const latestB = latestCharacterRefImage(charB);
        const refImageMatch =
            (latestA?.id === latestB?.id) && (latestA?.imageUrl === latestB?.imageUrl);
        return (
            charA.name === charB.name &&
            charA.appearance === charB.appearance &&
            charA.clothing === charB.clothing &&
            charA.colors === charB.colors &&
            hasConfirmedImageA === hasConfirmedImageB &&
            refImageMatch
        );
    });
}

/**
 * Deep equality for scenes. Includes referenceImage (场景母图) so new
 * thumbnails trigger a state sync.
 */
export function scenesEqual(a: Scene[], b: Scene[]): boolean {
    if (a.length !== b.length) return false;
    return a.every((sceneA, index) => {
        const sceneB = b[index];
        if (!sceneB || sceneA.id !== sceneB.id) return false;
        return (
            sceneA.description === sceneB.description &&
            sceneA.mood === sceneB.mood &&
            sceneA.episodeLocationId === sceneB.episodeLocationId &&
            sceneA.referenceImage?.imageUrl === sceneB.referenceImage?.imageUrl
        );
    });
}
