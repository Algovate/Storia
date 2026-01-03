/**
 * Model Capabilities Types
 *
 * Unified type definitions for AI model capabilities.
 * Supports both image and video generation models.
 */

// =============================================================================
// Base Types
// =============================================================================

export type ModelType = 'image' | 'video';

export interface BaseCapabilities {
    type: ModelType;
}

// =============================================================================
// Image Model Capabilities
// =============================================================================

export interface ImageModelCapabilities extends BaseCapabilities {
    type: 'image';
    /** Whether the model supports aspectRatio parameter */
    supportsAspectRatio: boolean;
    /** Whether the model supports resolution/imageSize parameter */
    supportsResolution: boolean;
    /** Whether the model supports reference images for consistency */
    supportsReferenceImages: boolean;
    /** Maximum number of reference images supported */
    maxReferenceImages: number;
    /** Default aspect ratio when not specified */
    defaultAspectRatio: string;
}

// =============================================================================
// Video Model Capabilities
// =============================================================================

export interface VideoModelCapabilities extends BaseCapabilities {
    type: 'video';
    /** Whether the model supports start frame (image-to-video) */
    supportsStartFrame: boolean;
    /** Whether the model supports end frame constraint */
    supportsEndFrame: boolean;
    /** Minimum video duration in seconds */
    minDuration: number;
    /** Maximum video duration in seconds */
    maxDuration: number;
    /** Discrete supported durations (if model only supports specific values) */
    supportedDurations?: number[];
    /** Whether generation is asynchronous */
    asyncGeneration: boolean;
    /** Supported output resolutions */
    resolutions: string[];
    /** Whether the model supports audio generation */
    supportsAudio: boolean;
    /** Supported aspect ratios */
    supportedAspectRatios?: string[];
}

// =============================================================================
// Union Types
// =============================================================================

export type ModelCapabilities = ImageModelCapabilities | VideoModelCapabilities;

// =============================================================================
// Type Guards
// =============================================================================

export function isImageModelCapabilities(
    caps: ModelCapabilities
): caps is ImageModelCapabilities {
    return caps.type === 'image';
}

export function isVideoModelCapabilities(
    caps: ModelCapabilities
): caps is VideoModelCapabilities {
    return caps.type === 'video';
}

// =============================================================================
// Default Capabilities
// =============================================================================

export const DEFAULT_IMAGE_CAPABILITIES: ImageModelCapabilities = {
    type: 'image',
    supportsAspectRatio: false,
    supportsResolution: false,
    supportsReferenceImages: true,
    maxReferenceImages: 1,
    defaultAspectRatio: '1:1',
};

export const DEFAULT_VIDEO_CAPABILITIES: VideoModelCapabilities = {
    type: 'video',
    supportsStartFrame: true,
    supportsEndFrame: false,
    minDuration: 4,
    maxDuration: 5,
    asyncGeneration: true,
    resolutions: ['720p'],
    supportsAudio: false,
};
