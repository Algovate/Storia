/**
 * Model Capabilities Module
 *
 * Unified module for managing AI model capabilities.
 * Provides type-safe access to model parameters and constraints.
 *
 * Usage:
 * ```typescript
 * import { getImageModelCapabilities, getVideoModelCapabilities, snapDuration } from '@/lib/modelCapabilities';
 *
 * // Image model
 * const imageCaps = getImageModelCapabilities('gemini-3-pro-image-preview');
 * if (imageCaps.supportsAspectRatio) {
 *   // pass aspectRatio parameter
 * }
 *
 * // Video model
 * const videoCaps = getVideoModelCapabilities('seedance-1-5-pro');
 * const duration = snapDuration('wan2.6-i2v', 5); // snaps to a supported duration when needed
 * ```
 */

// Re-export types
export type {
    ModelType,
    BaseCapabilities,
    ImageModelCapabilities,
    VideoModelCapabilities,
    ModelCapabilities,
} from './types';

export {
    isImageModelCapabilities,
    isVideoModelCapabilities,
    DEFAULT_IMAGE_CAPABILITIES,
    DEFAULT_VIDEO_CAPABILITIES,
} from './types';

// Re-export loader functions
export {
    getImageModelCapabilities,
    getVideoModelCapabilities,
    getImageEditModelCapabilities,
    isKnownImageModel,
    isKnownVideoModel,
    isKnownImageEditModel,
    getRegisteredImageModels,
    getRegisteredVideoModels,
    clearCapabilitiesCache,
} from './loader';

// =============================================================================
// Utility Functions
// =============================================================================

import { getImageModelCapabilities, getVideoModelCapabilities } from './loader';

/**
 * Check if an image model supports aspect ratio configuration
 */
export function supportsAspectRatio(modelName: string): boolean {
    return getImageModelCapabilities(modelName).supportsAspectRatio;
}

/**
 * Check if an image model supports resolution configuration
 */
export function supportsResolution(modelName: string): boolean {
    return getImageModelCapabilities(modelName).supportsResolution;
}

/**
 * Get maximum reference images for an image model
 */
export function getMaxReferenceImages(modelName: string): number {
    return getImageModelCapabilities(modelName).maxReferenceImages;
}

/**
 * Check if a video model supports end frame constraint
 */
export function supportsEndFrame(modelName: string): boolean {
    return getVideoModelCapabilities(modelName).supportsEndFrame;
}

/**
 * Check if a video model supports audio generation
 */
export function supportsAudio(modelName: string | null | undefined): boolean {
    if (!modelName) return false;
    return getVideoModelCapabilities(modelName).supportsAudio;
}

/**
 * Check if a video model supports reference images (for style/character consistency)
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
 * Check if a video model supports character video reference (角色视频参考)
 */
export function supportsCharacterVideoReference(modelName: string | null | undefined): boolean {
    if (!modelName) return false;
    const caps = getVideoModelCapabilities(modelName);
    return caps.supportsCharacterVideoReference === true;
}

/**
 * Check if a video model supports multi-shot narrative (多镜头叙事)
 */
export function supportsMultiShotNarrative(modelName: string | null | undefined): boolean {
    if (!modelName) return false;
    const caps = getVideoModelCapabilities(modelName);
    return caps.supportsMultiShotNarrative === true;
}

/**
 * Get multi-shot narrative type for a video model
 * Auto-inferred from capabilities:
 * - If supports_multi_shot_narrative && supports_reference_image -> 'text+image'
 * - If supports_multi_shot_narrative && !supports_reference_image -> 'text'
 * - Otherwise -> null
 * 
 * Note: The type is already inferred in the loader, this function ensures consistency.
 * 
 * Returns: 'text' | 'text+image' | null
 */
export function getMultiShotNarrativeType(modelName: string | null | undefined): 'text' | 'text+image' | null {
    if (!modelName) return null;
    const caps = getVideoModelCapabilities(modelName);
    
    // Return the already-inferred type from loader (ensures consistency)
    return caps.multiShotNarrativeType ?? null;
}

/**
 * Get supported durations for a video model (or undefined if continuous)
 */
export function getSupportedDurations(modelName: string): number[] | undefined {
    return getVideoModelCapabilities(modelName).supportedDurations;
}

/**
 * Clamp and snap duration to a video model's supported values
 */
export function snapDuration(modelName: string, requestedDuration: number): number {
    const caps = getVideoModelCapabilities(modelName);

    // Clamp to min/max
    let duration = Math.max(caps.minDuration, Math.min(caps.maxDuration, requestedDuration));

    // Snap to discrete values if required
    if (caps.supportedDurations && caps.supportedDurations.length > 0) {
        // Find closest supported duration
        duration = caps.supportedDurations.reduce((prev, curr) =>
            Math.abs(curr - requestedDuration) < Math.abs(prev - requestedDuration) ? curr : prev
        );
    }

    return Math.round(duration);
}

/**
 * Snap duration up to the next supported discrete value (ceil behavior)
 * For models with discrete durations:
 * - 5s -> 8s (up)
 * - 8s -> 8s (exact match)
 * - 9s -> 12s (up)
 * - 12s+ -> 12s (max)
 * 
 * For models with continuous durations, returns rounded value.
 */
export function snapDurationUp(modelName: string, requestedDuration: number): number {
    const caps = getVideoModelCapabilities(modelName);
    
    // Clamp to min/max first
    const clampedDuration = Math.max(caps.minDuration, Math.min(caps.maxDuration, requestedDuration));
    
    // If model has discrete supported durations, round up to the next one
    if (caps.supportedDurations && caps.supportedDurations.length > 0) {
        // Sort durations (should already be sorted, but ensure)
        const sortedDurations = [...caps.supportedDurations].sort((a, b) => a - b);
        
        // Find first supported duration that is >= requested duration
        // If not found (shouldn't happen after clamping), fallback to max
        return sortedDurations.find(d => d >= clampedDuration) ?? sortedDurations[sortedDurations.length - 1];
    }
    
    return Math.round(clampedDuration);
}
