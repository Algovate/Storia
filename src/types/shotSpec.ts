/**
 * ShotSpec Types - PRD 0.8 Production Layer
 *
 * ShotSpec represents production instructions for AI models.
 * It tells the AI "how to produce" the raw assets.
 */

// =============================================================================
// Core ShotSpec Types
// =============================================================================

/**
 * ShotSpec Type - what kind of asset to produce
 */
export type ShotSpecType = 'video' | 'image' | 'audio_tts' | 'audio_sfx';

/**
 * ShotSpec Status - production lifecycle
 */
export type ShotSpecStatus = 'pending' | 'generating' | 'completed' | 'failed';

/**
 * Video generation model identifier
 */
export type VideoModel =
    | 'local-ffmpeg'              // FFmpeg Ken Burns (fallback)
    | 'seedance-1-5-pro'          // 火山引擎 Seedance 1.5 Pro (default)
    | 'seedance-1-0-pro'
    | 'seedance-pro-fast'
    | 'volcengine-seedance-1-5-pro' // 火山引擎 Seedance 1.5 Pro
    | 'volcengine-seedance-pro-fast' // 火山引擎 Seedance 1.0 Pro Fast
    | 'sora-beta'                 // OpenAI Sora (future)
    | 'sora2'                     // OpenAI Sora 2
    | 'gptproto-sora2'            // GPTProto Sora 2 Official
    | 'gptproto-sora2-v3'         // GPTProto Sora 2 V3 JSON
    | 'gptproto-sora2-reverse'    // GPTProto Sora 2 Reverse (10-15s)
    | 'gptproto-sora2-pro'        // GPTProto Sora 2 Pro Official
    | 'gptproto-sora2-pro-reverse'// GPTProto Sora 2 Pro Reverse (10-25s)
    | 'yunwu-sora-2'              // Yunwu Sora 2
    | 'yunwu-sora-2-openai'       // Yunwu Sora 2 OpenAI
    | 'yunwu-grok'                // Yunwu Grok Video 3
    | 'wan2.6-i2v'                // 阿里云通义万相图像转视频
    | 'wan2.6-t2v'                 // 阿里云通义万相文本转视频
    | 'veo-beta'                  // Google Veo (future)
    | 'apimart-sora-2'            // Apimart Sora 2
    | 'apimart-wan2.6'            // Apimart Wan 2.6
    | 'apimart-veo3'              // Apimart Veo 3
    | 'apimart-hailuo'            // Apimart Hailuo
    | 'apimart-seedance'          // Apimart Seedance
    | 'apimart-doubao'            // Apimart Doubao Seedance 1.0 Pro
    | 'runway-gen4-turbo'         // Runway Gen4 Turbo
    | 'runway-gen3a-turbo';        // Runway Gen3a Turbo

// =============================================================================
// Input Specifications
// =============================================================================

/**
 * Video production inputs
 */
export interface VideoInputs {
    /** Start frame image URL (optional, for keyframe constraint) */
    startImage?: string | null;
    /** End frame image URL (optional, for first-last frame locking) */
    endImage?: string;
    /** Positive prompt describing the motion/action */
    positivePrompt: string;
    /** Negative prompt to avoid unwanted elements */
    negativePrompt?: string;
    /** Character reference image URL for consistency */
    characterReferenceUrl?: string;
    /** Output aspect ratio (optional, e.g. "16:9") */
    aspectRatio?: string;
    /** Multiple reference images for providers that support multi-image references */
    referenceImages?: string[];
    /** Additional reference video clips (OmniRef multi-modal) */
    referenceVideoClips?: string[];
    /** Additional reference audio clips (OmniRef multi-modal) */
    referenceAudioClips?: string[];
}

/**
 * Audio TTS production inputs
 */
export interface AudioTTSInputs {
    /** Text to speak */
    text: string;
    /** Character ID for voice lookup */
    characterId?: string;
    /** Voice configuration override */
    voiceId?: string;
    /** Emotion for this line */
    emotion?: string;
}

/**
 * Audio SFX production inputs
 */
export interface AudioSFXInputs {
    /** Sound effect description prompt */
    prompt: string;
    /** Duration in seconds */
    duration: number;
}

// =============================================================================
// Model Parameters
// =============================================================================

/**
 * Common model parameters
 */
export interface BaseModelParameters {
    /** Model identifier */
    model: VideoModel;
    /** Duration in seconds */
    duration: number;
    /** Random seed for reproducibility */
    seed?: number;
}

/**
 * Video model parameters
 */
export interface VideoModelParameters extends BaseModelParameters {
    /** Frames per second (default 24) */
    fps?: number;
    /** Motion intensity 1-10 (model-specific) */
    motionLevel?: number;
    /** CFG scale for guidance (model-specific) */
    cfgScale?: number;
    /** Camera motion type */
    cameraMotion?: 'zoom_in' | 'zoom_out' | 'pan_left' | 'pan_right' | 'static' | 'shake';
    /** Aspect ratio for video output */
    aspectRatio?: '16:9' | '9:16' | '1:1' | '4:3' | '3:4';
    /** Video resolution (e.g. 720p, 1080p) */
    resolution?: string;
}

/**
 * Volcengine-specific parameters (方言插槽)
 */
export interface VolcengineParams {
    /** Motion strength 1-10 */
    motion_strength?: number;
    /** Style preset */
    style_preset?: string;
}

// =============================================================================
// ShotSpec Definition
// =============================================================================

/**
 * Video ShotSpec
 */
export interface VideoShotSpec {
    id: string;
    panelId: string;
    type: 'video';
    inputs: VideoInputs;
    parameters: VideoModelParameters;
    /** Model-specific parameters (方言插槽) */
    vendorParams?: VolcengineParams | Record<string, unknown>;
    status: ShotSpecStatus;
    result?: {
        assetUrl: string;
        taskId?: string;
        metadata?: Record<string, unknown>;
    };
    createdAt?: Date;
    updatedAt?: Date;
}

/**
 * Audio TTS ShotSpec
 */
export interface AudioTTSShotSpec {
    id: string;
    panelId: string;
    type: 'audio_tts';
    inputs: AudioTTSInputs;
    status: ShotSpecStatus;
    result?: {
        assetUrl: string;
        duration?: number;
    };
}

/**
 * Audio SFX ShotSpec
 */
export interface AudioSFXShotSpec {
    id: string;
    panelId: string;
    type: 'audio_sfx';
    inputs: AudioSFXInputs;
    status: ShotSpecStatus;
    result?: {
        assetUrl: string;
    };
}

/**
 * Union type for all ShotSpec variants
 */
export type ShotSpec = VideoShotSpec | AudioTTSShotSpec | AudioSFXShotSpec;

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Create a default video ShotSpec from panel data
 */
export function createDefaultVideoShotSpec(
    panelId: string,
    startImage: string | null | undefined,
    action: string,
    options?: Partial<VideoModelParameters>
): VideoShotSpec {
    return {
        id: `shot_${panelId}_${Date.now()}`,
        panelId,
        type: 'video',
        inputs: {
            startImage: startImage || undefined,
            positivePrompt: action,
            negativePrompt: 'distorted, blur, text, watermark, low quality',
        },
        parameters: {
            model: 'seedance-1-5-pro',
            duration: options?.duration ?? 5,
            fps: options?.fps ?? 24,
            motionLevel: options?.motionLevel ?? 5,
            cameraMotion: options?.cameraMotion ?? 'static',
            ...options,
        },
        status: 'pending',
    };
}

/**
 * Check if a ShotSpec is for video production
 */
export function isVideoShotSpec(spec: ShotSpec): spec is VideoShotSpec {
    return spec.type === 'video';
}

/**
 * Serialize ShotSpec to JSON string for storage
 */
export function serializeShotSpec(spec: ShotSpec): string {
    return JSON.stringify(spec);
}

/**
 * Parse ShotSpec from JSON string
 */
export function parseShotSpec(json: string): ShotSpec | null {
    try {
        return JSON.parse(json) as ShotSpec;
    } catch {
        return null;
    }
}
