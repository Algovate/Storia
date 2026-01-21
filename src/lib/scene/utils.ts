import type { Scene } from "@/types/episode";

/**
 * Utility functions for Scene data access
 * 
 * These functions provide a unified interface for accessing scene location data,
 * following the principle that location information should come from EpisodeLocation
 * rather than being duplicated in Scene.
 */

/**
 * Get the location setting for a scene
 * Priority: episodeLocation.setting > episodeLocation.name
 * 
 * @param scene - Scene object with optional episodeLocation
 * @returns Location setting string or null
 */
export function getSceneLocationSetting(
    scene: Scene | null | undefined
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
 * @param scene - Scene object with optional episodeLocation
 * @returns Location name string or null
 */
export function getSceneLocationName(
    scene: Scene | null | undefined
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
 * @param scene - Scene object with optional episodeLocation
 * @returns Location description string or null
 */
export function getSceneLocationDescription(
    scene: Scene | null | undefined
): string | null {
    if (!scene) return null;
    return scene.episodeLocation?.description || null;
}

/**
 * Get the location mood for a scene
 * Priority: scene.mood (scene-specific) > episodeLocation.mood (location-specific)
 * 
 * @param scene - Scene object with optional episodeLocation
 * @returns Mood string or null
 */
export function getSceneMood(
    scene: Scene | null | undefined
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
 * @param scene - Scene object with optional episodeLocation
 * @returns Formatted location string or null
 */
export function getSceneLocationDisplay(
    scene: Scene | null | undefined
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
 * @param scene - Scene object with optional episodeLocation
 * @returns True if scene has location information
 */
export function hasSceneLocation(
    scene: Scene | null | undefined
): boolean {
    return !!(scene?.episodeLocation);
}
