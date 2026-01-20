/**
 * Progress Tracking Utilities
 * 
 * Handles progress reporting during story parsing operations.
 */

import type { SaveProgress } from "../storyService";

/**
 * Merge progress objects, accumulating arrays
 */
export function mergeProgress(target: SaveProgress, source: SaveProgress): void {
    if (source.charactersCreated) {
        target.charactersCreated = [...(target.charactersCreated || []), ...source.charactersCreated];
    }
    if (source.charactersMatched) {
        target.charactersMatched = [...(target.charactersMatched || []), ...source.charactersMatched];
    }
    if (source.charactersUpdated) {
        target.charactersUpdated = [...(target.charactersUpdated || []), ...source.charactersUpdated];
    }
    if (source.itemsCreated) {
        target.itemsCreated = [...(target.itemsCreated || []), ...source.itemsCreated];
    }
    if (source.itemsMatched) {
        target.itemsMatched = [...(target.itemsMatched || []), ...source.itemsMatched];
    }
    if (source.scenesCreated) {
        target.scenesCreated = [...(target.scenesCreated || []), ...source.scenesCreated];
    }
    if (source.locationsMatched) {
        target.locationsMatched = [...(target.locationsMatched || []), ...source.locationsMatched];
    }
}

/**
 * Create a progress collector that accumulates data without calling external callbacks
 */
export function createProgressCollector(
    target: SaveProgress
): (progress: SaveProgress) => void {
    return (progress: SaveProgress) => {
        mergeProgress(target, progress);
    };
}
