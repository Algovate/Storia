import type { Scene } from "@/types/episode";

/**
 * Utility functions for Scene data access
 * 
 * These functions provide a unified interface for accessing scene location data,
 * following the principle that location information should come from EpisodeLocation
 * rather than being duplicated in Scene.
 */

/**
 * Type for scene with optional episodeLocation (compatible with Prisma query results)
 */
type SceneWithLocation = {
    episodeLocation?: {
        setting?: string | null;
        name?: string | null;
        description?: string | null;
        mood?: string | null;
    } | null;
} | null | undefined;

/**
 * Get the location setting for a scene
 * Priority: episodeLocation.setting > episodeLocation.name
 * 
 * @param scene - Scene object with optional episodeLocation (compatible with Prisma query results)
 * @returns Location setting string or null
 */
export function getSceneLocationSetting(
    scene: SceneWithLocation | Scene | null | undefined
): string | null {
    if (!scene) return null;
    
    // Priority: episodeLocation.setting > episodeLocation.name
    if (scene.episodeLocation?.setting) {
        return scene.episodeLocation.setting;
    }
    if (scene.episodeLocation?.name) {
        return scene.episodeLocation.name;
    }
    
    return null;
}

/**
 * Get the location name for a scene
 * Priority: episodeLocation.name > episodeLocation.setting
 * 
 * @param scene - Scene object with optional episodeLocation (compatible with Prisma query results)
 * @returns Location name string or null
 */
export function getSceneLocationName(
    scene: SceneWithLocation | Scene | null | undefined
): string | null {
    if (!scene) return null;
    
    // Priority: episodeLocation.name > episodeLocation.setting
    if (scene.episodeLocation?.name) {
        return scene.episodeLocation.name;
    }
    if (scene.episodeLocation?.setting) {
        return scene.episodeLocation.setting;
    }
    
    return null;
}

/**
 * Get the location description for a scene
 * 
 * @param scene - Scene object with optional episodeLocation (compatible with Prisma query results)
 * @returns Location description string or null
 */
export function getSceneLocationDescription(
    scene: SceneWithLocation | Scene | null | undefined
): string | null {
    if (!scene) return null;
    return scene.episodeLocation?.description || null;
}

/**
 * Get the location mood for a scene
 * Priority: scene.mood (scene-specific) > episodeLocation.mood (location-specific)
 * 
 * @param scene - Scene object with optional episodeLocation (compatible with Prisma query results)
 * @returns Mood string or null
 */
export function getSceneMood(
    scene: (SceneWithLocation & { mood?: string | null }) | Scene | null | undefined
): string | null {
    if (!scene) return null;
    
    // Scene mood takes priority as it's scene-specific
    if (scene.mood) {
        return scene.mood;
    }
    
    // Fallback to location mood
    return scene.episodeLocation?.mood || null;
}

/**
 * Get a formatted location string for display
 * Format: "LocationName: Setting" or just "LocationName"
 * 
 * @param scene - Scene object with optional episodeLocation (compatible with Prisma query results)
 * @returns Formatted location string or null
 */
export function getSceneLocationDisplay(
    scene: SceneWithLocation | Scene | null | undefined
): string | null {
    if (!scene?.episodeLocation) return null;
    
    const name = scene.episodeLocation.name;
    const setting = scene.episodeLocation.setting;
    
    if (name && setting && name !== setting) {
        return `${name}: ${setting}`;
    }
    
    return name || setting || null;
}

/**
 * Check if a scene has location information
 * 
 * @param scene - Scene object with optional episodeLocation (compatible with Prisma query results)
 * @returns True if scene has location information
 */
export function hasSceneLocation(
    scene: SceneWithLocation | Scene | null | undefined
): boolean {
    return !!(scene?.episodeLocation);
}
