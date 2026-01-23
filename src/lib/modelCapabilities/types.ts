/**
 * Model Capabilities Types
 *
 * Unified type definitions for AI model capabilities.
 * Supports both image and video generation models.
 */

// =============================================================================
// Base Types
// =============================================================================

export type ModelType = 'image' | 'video' | 'image-edit';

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
    /** Default resolution when not specified (e.g., "1920x1920") */
    defaultResolution?: string;
}

// =============================================================================
// Video Model Capabilities
// =============================================================================

/**
 * Video Model Family
 * Used for explicit model family identification
 */
export type VideoModelFamily =
    | 'sora2'           // Sora 2 family (including Reverse / Yunwu variants)
    | 'sora2-pro'       // Sora 2 Pro family
    | 'seedance'        // Volcengine Seedance family
    | 'other';          // Other models

export interface VideoModelCapabilities extends BaseCapabilities {
    type: 'video';
    /** Explicit model family identification */
    modelFamily: VideoModelFamily;
    /** Whether the model supports start frame (image-to-video) */
    supportsStartFrame: boolean;
    /** Whether the model supports end frame constraint */
    supportsEndFrame: boolean;
    /** Whether the model supports reference images (for style/character consistency) */
    supportsReferenceImage?: boolean;
    /** Whether the model supports multiple reference images */
    supportsMultipleReferenceImages?: boolean;
    /** Maximum number of reference images (if supportsMultipleReferenceImages is true) */
    maxReferenceImages?: number | null;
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
// Image Edit Model Capabilities
// =============================================================================

export interface ImageEditModelCapabilities extends BaseCapabilities {
    type: 'image-edit';
    /** Whether model supports text prompt for editing */
    supportsPrompt: boolean;
    /** Whether model supports source image input */
    supportsSourceImage: boolean;
    /** Whether model supports seed control */
    supportsSeed?: boolean;
    /** Whether model supports guidance scale */
    supportsGuidanceScale: boolean;
    /** Default guidance scale */
    defaultGuidanceScale?: number;
    /** Range for guidance scale */
    guidanceScaleRange?: { min: number; max: number };
    /** Supported output sizes */
    supportedSizes?: string[];
    /** Default output size */
    defaultSize?: string;
    /** Whether model supports watermark */
    supportsWatermark?: boolean;
    /** Model specific capabilities tags */
    capabilities?: string[];
    /** Recommended use cases */
    useCases?: string[];

    // UI Metadata (from YAML)
    label?: string;
    badge?: string;
    description?: string;
}

// =============================================================================
// Union Types
// =============================================================================

export type ModelCapabilities = ImageModelCapabilities | VideoModelCapabilities | ImageEditModelCapabilities;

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

export function isImageEditModelCapabilities(
    caps: ModelCapabilities
): caps is ImageEditModelCapabilities {
    return caps.type === 'image-edit';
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
    modelFamily: 'other',
    supportsStartFrame: true,
    supportsEndFrame: false,
    minDuration: 4,
    maxDuration: 5,
    asyncGeneration: true,
    resolutions: ['720p'],
    supportsAudio: false,
};

export const DEFAULT_IMAGE_EDIT_CAPABILITIES: ImageEditModelCapabilities = {
    type: 'image-edit',
    supportsPrompt: true,
    supportsSourceImage: true,
    supportsGuidanceScale: false,
};
