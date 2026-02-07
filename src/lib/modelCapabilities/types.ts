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
    /** Map aspect ratios to specific resolutions (e.g., "16:9" -> "2560x1440") */
    resolutionMap?: Record<string, string>;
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
    /** Whether the model supports character video reference (角色视频参考) */
    supportsCharacterVideoReference?: boolean;
    /** Whether the model supports multiple reference images (auto-inferred from maxReferenceImages: true if maxReferenceImages > 1 or null) */
    supportsMultipleReferenceImages?: boolean;
    /** Maximum number of reference images (if null or > 1, then supportsMultipleReferenceImages is true) */
    maxReferenceImages?: number | null;
    /** Minimum video duration in seconds */
    minDuration: number;
    /** Maximum video duration in seconds */
    maxDuration: number;
    /** Default video duration in seconds */
    defaultDuration?: number;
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
    /** Whether the model supports multi-shot narrative (多镜头叙事) */
    supportsMultiShotNarrative?: boolean;
    /**
     * Multi-shot narrative support type (auto-inferred from capabilities):
     * - 'text+image' if supports_multi_shot_narrative && supports_reference_image
     * - 'text' if supports_multi_shot_narrative && !supports_reference_image
     * - null otherwise
     */
    multiShotNarrativeType?: 'text' | 'text+image' | null;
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
