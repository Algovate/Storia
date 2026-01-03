/**
 * Video Adapter Interface - PRD 0.8 Adapter Pattern
 *
 * Abstracts different AI video generation models.
 * Each adapter translates ShotSpec to model-specific API calls.
 */

import { VideoShotSpec } from '@/types/shotSpec';

// =============================================================================
// Types
// =============================================================================

/**
 * Result of video generation
 */
export interface GenerationResult {
    success: boolean;
    assetUrl?: string;
    taskId?: string;
    error?: string;
    metadata?: Record<string, unknown>;
}

/**
 * Async task status (for polling-based APIs)
 */
export interface TaskStatus {
    status: 'pending' | 'processing' | 'completed' | 'failed';
    assetUrl?: string;
    progress?: number;
    error?: string;
}

/**
 * Adapter capabilities declaration
 */
export interface AdapterCapabilities {
    /** Supports start/end frame constraint */
    supportsKeyframeConstraint: boolean;
    /** Whether the model supports end frame constraint specifically */
    supportsEndFrame?: boolean;
    /** Maximum video duration in seconds */
    maxDuration: number;
    /** Minimum video duration in seconds */
    minDuration: number;
    /** Discrete supported durations (if model only supports specific values like 4, 8, 12) */
    supportedDurations?: number[];
    /** Whether generation is synchronous or async */
    asyncGeneration: boolean;
    /** Supported output resolutions */
    resolutions: string[];
    /** Whether the model supports audio generation */
    supportsAudio?: boolean;
    /** Supported aspect ratios */
    supportedAspectRatios?: string[];
}


/**
 * Video Adapter Interface
 */
export interface VideoAdapter {
    /** Adapter name */
    name: string;

    /**
     * Generate video from ShotSpec
     * @returns GenerationResult with assetUrl (sync) or taskId (async)
     */
    generate(spec: VideoShotSpec): Promise<GenerationResult>;

    /**
     * Check status of async generation task
     * Only applicable for adapters with asyncGeneration=true
     */
    checkStatus?(taskId: string): Promise<TaskStatus>;

    /**
     * Get adapter capabilities
     */
    getCapabilities(): AdapterCapabilities;
}

// =============================================================================
// Adapter Registry
// =============================================================================

const adapterRegistry: Map<string, () => VideoAdapter> = new Map();

/**
 * Register a video adapter
 */
export function registerAdapter(model: string, factory: () => VideoAdapter): void {
    adapterRegistry.set(model, factory);
}

/**
 * Get a video adapter by model name
 */
export function getVideoAdapter(model: string): VideoAdapter {
    const factory = adapterRegistry.get(model);
    if (!factory) {
        // Fallback to local-ffmpeg
        const fallbackFactory = adapterRegistry.get('local-ffmpeg');
        if (!fallbackFactory) {
            throw new Error(`No adapter found for model: ${model}`);
        }
        console.warn(`Adapter not found for model "${model}", falling back to local-ffmpeg`);
        return fallbackFactory();
    }
    return factory();
}

/**
 * List all registered adapter models
 */
export function listAdapters(): string[] {
    return Array.from(adapterRegistry.keys());
}

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Update ShotSpec status based on generation result
 */
export function updateSpecStatus(
    spec: VideoShotSpec,
    result: GenerationResult
): VideoShotSpec {
    return {
        ...spec,
        status: result.success ? 'completed' : 'failed',
        result: result.success
            ? {
                assetUrl: result.assetUrl!,
                taskId: result.taskId,
                metadata: result.metadata,
            }
            : undefined,
    };
}
