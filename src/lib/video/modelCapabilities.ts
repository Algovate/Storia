/**
 * Video Model Capabilities for Segment Chain Generation Detection
 * Determines when a panel will require segment chain generation due to duration limits
 * 
 * Note: This module is client-safe and doesn't import server-only dependencies
 */

import type { Panel } from "@/types/episode";
import { parsePanelKeyframes } from "@/lib/panels/keyframes";

/**
 * Model duration limits (from models.yaml)
 * Maps model name to its max duration in seconds
 * 
 * Note: This is a fallback for client-side code. For server-side code,
 * use getVideoModelCapabilities() from @/lib/modelCapabilities instead.
 * 
 * TODO: Consider migrating to API-based model capabilities for client components
 */
const MODEL_MAX_DURATIONS: Record<string, number> = {
    // Wan models (Alibaba)
    'wan2.6-i2v': 15,
    'wan2.6-t2v': 15,

    // Volcengine Seedance models
    'volcengine-seedance': 12,           // alias -> seedance-1-5-pro
    'volcengine-seedance-1-5-pro': 12,   // alias -> seedance-1-5-pro
    'seedance-1-5-pro': 12,
    'seedance-1-0-pro': 10,
    'volcengine-seedance-pro-fast': 6,   // alias -> seedance-pro-fast
    'seedance-pro-fast': 6,

    // OpenAI Sora 2 models
    'sora2': 12,                         // alias -> sora-2
    'sora-2': 12,

    // GPTProto Sora 2 variants
    'gptproto-sora2': 15,                // alias -> gptproto-sora-2
    'gptproto-sora-2': 15,
    'gptproto-sora2-pro': 25,            // alias -> gptproto-sora-2-pro
    'gptproto-sora-2-pro': 25,
    'gptproto-sora2-official': 12,
    'gptproto-sora2-pro-official': 12,
    'gptproto-sora2-v3': 12,             // alias -> gptproto-sora-2
    'gptproto-sora2-pro-v3': 12,
    'gptproto-sora2-reverse': 15,        // alias -> gptproto-sora-2-reverse
    'gptproto-sora-2-reverse': 15,
    'gptproto-sora2-pro-reverse': 25,    // alias -> gptproto-sora-2-pro-reverse
    'gptproto-sora-2-pro-reverse': 25,

    // Local FFmpeg
    'local-ffmpeg': 60,

    // Yunwu Sora 2
    'yunwu-sora-2': 12,
    'yunwu-sora-2-openai': 15,

    // Apimart Sora 2
    'apimart-sora-2': 15,

    // Apimart Wan 2.6
    'apimart-wan2.6': 15,

    // Apimart Veo 3
    'apimart-veo3': 8,

    // Apimart Hailuo
    'apimart-hailuo': 10,

    // Apimart Seedance
    'apimart-seedance': 12,

    // Apimart Doubao
    'apimart-doubao': 12,
};

/**
 * Discrete duration values allowed by specific models
 * Maps model name to array of supported durations, or null for continuous
 * 
 * Note: This is a fallback for client-side code. For server-side code,
 * use getVideoModelCapabilities() from @/lib/modelCapabilities instead.
 */
const MODEL_DISCRETE_DURATIONS: Record<string, number[]> = {
    // Wan models
    'wan2.6-i2v': [5, 10, 15],
    'wan2.6-t2v': [5, 10, 15],

    // OpenAI Sora 2
    'sora2': [4, 8, 12],                  // alias -> sora-2
    'sora-2': [4, 8, 12],

    // GPTProto Sora 2 variants
    'gptproto-sora2': [4, 8, 12, 15],     // alias -> gptproto-sora-2
    'gptproto-sora-2': [4, 8, 12, 15],
    'gptproto-sora2-pro': [4, 8, 12, 15, 20, 25], // alias -> gptproto-sora-2-pro
    'gptproto-sora-2-pro': [4, 8, 12, 15, 20, 25],
    'gptproto-sora2-reverse': [10, 15],   // alias -> gptproto-sora-2-reverse
    'gptproto-sora-2-reverse': [10, 15],
    'gptproto-sora2-pro-reverse': [10, 15, 25], // alias -> gptproto-sora-2-pro-reverse
    'gptproto-sora-2-pro-reverse': [10, 15, 25],

    // Yunwu Sora 2
    'yunwu-sora-2': [4, 8, 12],
    'yunwu-sora-2-openai': [10, 15],

    // Apimart Sora 2
    'apimart-sora-2': [10, 15],

    // Apimart Wan 2.6
    'apimart-wan2.6': [5, 10, 15],

    // Apimart Veo 3
    'apimart-veo3': [8],

    // Apimart Hailuo
    'apimart-hailuo': [5, 10],

    // Apimart Seedance
    // Seedance supports range 4-12. We'll offer common values.
    'apimart-seedance': [5, 8, 10],

    // Apimart Doubao
    // Seedance 1.0 supports 2-12s. Default 5.
    'apimart-doubao': [5, 8, 10],
};

/**
 * Get allowed discrete durations for a model, or null if continuous
 */
export function getDiscreteDurations(model: string | null | undefined): number[] | null {
    if (!model) return null;
    return MODEL_DISCRETE_DURATIONS[model] ?? null;
}

/**
 * Models that support end-frame constraints (required for chain generation)
 * 
 * Note: local-ffmpeg does NOT support end frames - it only uses startImage
 * with Ken Burns effects. Do not add it here unless the adapter is updated.
 * 
 * Note: This is a fallback for client-side code. For server-side code,
 * use getVideoModelCapabilities() from @/lib/modelCapabilities instead.
 */
const END_FRAME_SUPPORTED_MODELS = [
    'volcengine-seedance',
    'volcengine-seedance-1-5-pro',
    'seedance-1-5-pro',
    'seedance-1-0-pro',
] as const;

/**
 * Check if a video model supports end-frame constraints
 */
export function supportsEndFrame(model: string | null | undefined): boolean {
    if (!model) return false;
    return (END_FRAME_SUPPORTED_MODELS as readonly string[]).includes(model);
}

/**
 * Models that support audio generation
 * 
 * Note: This is a fallback for client-side code. For server-side code,
 * use getVideoModelCapabilities() from @/lib/modelCapabilities instead.
 */
const AUDIO_SUPPORTED_MODELS = [
    'volcengine-seedance',
    'volcengine-seedance-1-5-pro',
    'seedance-1-5-pro',
] as const;

/**
 * Check if a video model supports audio generation
 */
export function supportsAudio(model: string | null | undefined): boolean {
    if (!model) return false;
    return (AUDIO_SUPPORTED_MODELS as readonly string[]).includes(model);
}


/**
 * Get the maximum duration supported by a video model
 */
export function getMaxDuration(model: string | null | undefined): number {
    if (!model) return Infinity;
    return MODEL_MAX_DURATIONS[model] ?? Infinity;
}

/**
 * Determine if a panel will trigger chain generation
 * Segment chain generation is triggered when panel duration exceeds model's max duration
 * 
 * @param panel - The panel to check
 * @param videoModel - The video model to use
 * @returns true if segment chain generation will be triggered
 */
function getKeyframeChainStats(panel: Panel): { keyframeCount: number; segmentCount: number } {
    if (!panel.imageUrl) return { keyframeCount: 0, segmentCount: 0 };
    const keyframes = parsePanelKeyframes(panel.keyframes)
        .filter((frame) => frame.timeRatio > 0 && frame.timeRatio <= 1)
        .sort((a, b) => a.timeRatio - b.timeRatio);
    if (keyframes.length === 0) return { keyframeCount: 0, segmentCount: 0 };
    const lastRatio = keyframes[keyframes.length - 1].timeRatio;
    const tailSegment = lastRatio < 0.999 ? 1 : 0;
    return { keyframeCount: keyframes.length, segmentCount: keyframes.length + tailSegment };
}

export function willTriggerChainGeneration(
    panel: Panel,
    videoModel: string | null | undefined
): boolean {
    // Check if model supports end-frame (required for segment chain generation)
    if (!supportsEndFrame(videoModel)) {
        return false;
    }

    const { segmentCount } = getKeyframeChainStats(panel);
    if (segmentCount > 1) {
        return true;
    }

    // Get panel duration (default to 5 seconds if not set)
    const panelDuration = panel.targetVideoDuration ?? panel.videoDuration ?? 5;

    // Get model's max duration
    const maxDuration = getMaxDuration(videoModel);

    // Segment chain generation is needed if panel duration exceeds model's max
    return panelDuration > maxDuration;
}

/**
 * Get segment chain generation tooltip text
 */
export function getChainGenerationTooltip(
    panel: Panel,
    videoModel: string | null | undefined
): string {
    const { keyframeCount, segmentCount } = getKeyframeChainStats(panel);
    if (supportsEndFrame(videoModel) && segmentCount > 1) {
        return `🔗 关键帧分段生成\n关键帧 ${keyframeCount} 张\n将按时间比例分为 ${segmentCount} 段`;
    }

    const panelDuration = panel.targetVideoDuration ?? panel.videoDuration ?? 5;
    const maxDuration = getMaxDuration(videoModel);

    return `🔗 分段生成链\n时长 ${panelDuration}s 超过模型上限 ${maxDuration}s\n将拆分为多段生成`;
}
