/**
 * Reference Image Types
 * Shared types for reference image status checking and management
 */

/**
 * Missing resource information
 */
export interface MissingResource {
    id: string;
    name: string;
    category?: string | null;
}

/**
 * Reference status for a single resource type
 */
export interface ResourceReferenceStatus {
    total: number;
    withConfirmedRef: number;
    missing: MissingResource[];
}

/**
 * Complete reference status for an episode
 */
export interface ReferenceStatus {
    characters: ResourceReferenceStatus;
    scenes: ResourceReferenceStatus;
    items: ResourceReferenceStatus;
    hasAnyMissing: boolean;
}

/**
 * Result of checking main character reference
 */
export interface MainCharacterReferenceCheck {
    hasReference: boolean;
    characterId?: string;
    characterName?: string;
}
