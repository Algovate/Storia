/**
 * Phase Normalization Utilities
 * Shared utilities for normalizing ShotTimelinePhase objects
 */

import type { ShotTimelinePhase } from "@/types/keyframes";

/**
 * Default camera info when not specified
 */
const DEFAULT_CAMERA_INFO = "35mm, 固定镜头";

/**
 * Get default purpose for a phase based on its position
 */
export function getDefaultPurpose(index: number, total: number): string {
    if (index === 0) return "确立场景和基调";
    if (index === total - 1) return "完成动作序列";
    return "展示关键过渡时刻";
}

/**
 * Generate default label for a phase
 */
export function getDefaultLabel(index: number): string {
    const phaseNumber = index + 1;
    return `C${String(phaseNumber).padStart(2, '0')}`;
}

/**
 * Normalize a phase to ensure all required fields are present
 * This is the standard normalization for phases from AI responses
 */
export function normalizePhase(
    phase: Partial<ShotTimelinePhase>,
    index: number,
    duration: number,
    totalPhases: number
): ShotTimelinePhase {
    const startTime = typeof phase.startTime === "number" 
        ? phase.startTime 
        : (index * duration) / totalPhases;
    const endTime = typeof phase.endTime === "number"
        ? phase.endTime
        : Math.min((index + 1) * duration / totalPhases, duration);

    return {
        startTime: Number(startTime.toFixed(2)),
        endTime: Number(endTime.toFixed(2)),
        label: phase.label || getDefaultLabel(index),
        sceneDescription: phase.sceneDescription || phase.description || "",
        action: phase.action || "",
        dialogue: phase.dialogue || null,
        narration: phase.narration || null,
        description: phase.description || `${phase.sceneDescription || ""} ${phase.action || ""}`.trim(),
        cameraInfo: phase.cameraInfo || DEFAULT_CAMERA_INFO,
        purpose: phase.purpose || getDefaultPurpose(index, totalPhases),
    };
}

/**
 * Normalize phases from ParsedPanel shotTimeline format
 * This handles the simpler format used in story parsing
 */
export function normalizePhasesFromParsedPanel(
    timeline: Array<{ duration: number; action: string; cameraMovement: string }>
): ShotTimelinePhase[] {
    let currentTime = 0;
    return timeline.map((phase, index) => {
        const startTime = Number(currentTime.toFixed(2));
        const endTime = Number((currentTime + phase.duration).toFixed(2));
        currentTime += phase.duration;

        return {
            startTime,
            endTime,
            label: getDefaultLabel(index),
            sceneDescription: "", // Empty scene description (action will be used instead)
            action: phase.action,
            dialogue: null,
            narration: null,
            description: phase.action, // Fallback
            cameraInfo: phase.cameraMovement || "35mm, static",
            purpose: getDefaultPurpose(index, timeline.length),
        };
    });
}
