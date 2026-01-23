/**
 * Video Model Family Helpers
 *
 * Utility functions for working with video model families and capabilities.
 */

import { getVideoModelCapabilities } from '../modelCapabilities/loader';
import { VideoModelFamily } from '../modelCapabilities/types';

/**
 * Check if a model belongs to the Sora 2 family (including all variants)
 */
export function isSora2Model(modelName: string): boolean {
    const caps = getVideoModelCapabilities(modelName);
    return caps.modelFamily === 'sora2' || caps.modelFamily === 'sora2-pro';
}

/**
 * Check if a model belongs to the Sora 2 Pro family specifically
 */
export function isSora2ProModel(modelName: string): boolean {
    const caps = getVideoModelCapabilities(modelName);
    return caps.modelFamily === 'sora2-pro';
}

/**
 * Check if a model supports reference images (for style/character consistency)
 * 
 * Note: Reference images are used for style and character consistency, not to control
 * the first frame of the video (that would be start frames, controlled by supportsStartFrame).
 */
export function supportsReferenceImage(modelName: string | null | undefined): boolean {
    if (!modelName) return false;
    const caps = getVideoModelCapabilities(modelName);
    return caps.supportsReferenceImage === true;
}

/**
 * Check if a model belongs to the Seedance family
 */
export function isSeedanceModel(modelName: string): boolean {
    const caps = getVideoModelCapabilities(modelName);
    return caps.modelFamily === 'seedance';
}

/**
 * Get the model family for a given model
 */
export function getModelFamily(modelName: string): VideoModelFamily {
    return getVideoModelCapabilities(modelName).modelFamily;
}

/**
 * Determine the badge for a model based on its configuration
 */
export function getModelBadge(config: Record<string, unknown>, key: string): string {
    if (config.badge) return config.badge as string;

    // Use explicit model family if available
    if (config.model_family) {
        // Format family for display
        const family = config.model_family as string;
        switch (family) {
            case 'sora2':
                return 'Sora 2';
            case 'sora2-pro':
                return 'Sora 2 Pro';
            case 'seedance':
                return 'Seedance';
            case 'other':
                return ''; // Don't show badge for 'other'
            default:
                // Capitalize first letter for other families
                return family.charAt(0).toUpperCase() + family.slice(1);
        }
    }

    // Fallback heuristic
    const name = config.name as string | undefined;
    const lowerName = (name || key).toLowerCase();
    if (lowerName.includes('pro') || lowerName.includes('plus') || lowerName.includes('max')) {
        return 'Pro';
    }

    return ''; // Default to no badge
}
