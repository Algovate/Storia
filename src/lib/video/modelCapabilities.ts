/**
 * Video Model Capabilities for Segment Chain Generation Detection
 * Determines when a panel will require segment chain generation due to duration limits
 * 
 * Note: This module is client-safe and doesn't import server-only dependencies
 */

import type { Panel } from "@/types/episode";
import { parsePanelKeyframes } from "@/lib/panels/keyframes";
import {
    MODEL_MAX_DURATIONS,
    MODEL_DISCRETE_DURATIONS,
    END_FRAME_SUPPORTED_MODELS,
    AUDIO_SUPPORTED_MODELS,
    MODEL_FAMILIES
} from "./generatedModelCapabilities";

/**
 * Get allowed discrete durations for a model, or null if continuous
 */
export function getDiscreteDurations(model: string | null | undefined): number[] | null {
    if (!model) return null;
    return MODEL_DISCRETE_DURATIONS[model] ?? null;
}

/**
 * Check if a video model supports end-frame constraints
 */
export function supportsEndFrame(model: string | null | undefined): boolean {
    if (!model) return false;
    return (END_FRAME_SUPPORTED_MODELS as readonly string[]).includes(model);
}

/**
 * Check if a video model supports audio generation
 */
export function supportsAudio(model: string | null | undefined): boolean {
    if (!model) return false;
    return (AUDIO_SUPPORTED_MODELS as readonly string[]).includes(model);
}

/**
 * Check if a model belongs to the Sora family.
 * Client-safe check based on generated family mapping from models.yaml.
 */
export function isSoraFamilyModel(model: string | null | undefined): boolean {
    if (!model) return false;
    const family = MODEL_FAMILIES[model];
    return family === "sora2" || family === "sora2-pro";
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
        .sort((a, b: any) => a.timeRatio - b.timeRatio);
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
    const panelDuration = panel.targetVideoDuration ?? panel.videoDuration ?? 10;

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

    const panelDuration = panel.targetVideoDuration ?? panel.videoDuration ?? 10;
    const maxDuration = getMaxDuration(videoModel);

    return `🔗 分段生成链\n时长 ${panelDuration}s 超过模型上限 ${maxDuration}s\n将拆分为多段生成`;
}
