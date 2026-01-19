/**
 * Shot Timeline Formatter
 * Convert ShotTimelinePhase list to professional Sora prompt format
 * Enhanced with rich descriptions, rhythm, and visual variation
 */

import type { ShotTimelinePhase } from "@/types/keyframes";

const DEFAULT_CAMERA_INFO = "35mm, static";
const SCENE_SIMILARITY_THRESHOLD = 0.3;

/**
 * Format Shot Timeline phases to professional Sora prompt format
 * Reference: docs/sora/sora.prompt (Optimized Shot List format)
 * Enhanced to create richer, more nuanced descriptions with rhythm and variation
 */
export function formatShotTimeline(
    phases: ShotTimelinePhase[]
): string {
    if (!phases || phases.length === 0) {
        return "";
    }

    const lines: string[] = [];

    for (let i = 0; i < phases.length; i++) {
        const phase = phases[i];
        const previousPhase = i > 0 ? phases[i - 1] : null;

        // Camera info
        const cameraInfo = phase.cameraInfo || DEFAULT_CAMERA_INFO;
        lines.push(`(${cameraInfo})`);

        // Build enriched description with structure and rhythm
        const enrichedDescription = enrichPhaseDescription(phase, previousPhase);
        if (enrichedDescription) {
            lines.push(enrichedDescription);
        }

        // Add blank line between phases
        lines.push("");
    }

    return lines.join("\n").trim();
}

/**
 * Enrich phase description with structure, rhythm, and visual details
 * Creates a layered description: scene → action → camera → lighting → emotion
 */
function enrichPhaseDescription(
    phase: ShotTimelinePhase,
    previousPhase: ShotTimelinePhase | null
): string {
    const parts: string[] = [];

    // 1. Scene description (foundation layer)
    if (phase.sceneDescription) {
        parts.push(phase.sceneDescription);
    }

    // 2. Action description
    if (phase.action) {
        parts.push(phase.action);
    }

    // 3. Visual highlights from description (if not already covered)
    if (phase.description) {
        const highlights = extractVisualHighlights(phase.description);
        parts.push(...highlights);
    }

    // 4. Phase contrast (emphasize changes from previous phase)
    if (previousPhase) {
        const contrast = buildPhaseContrast(phase, previousPhase);
        if (contrast) {
            parts.push(contrast);
        }
    }

    // 5. Dialogue (if present)
    if (phase.dialogue) {
        parts.push(`对白：${phase.dialogue}`);
    }

    // 6. Narration (if present)
    if (phase.narration) {
        parts.push(`旁白：${phase.narration}`);
    }

    return normalizeDescription(parts.join("。"));
}

/**
 * Normalize description by cleaning up punctuation
 */
function normalizeDescription(description: string): string {
    return description.replace(/。+/g, "。").trim();
}

/**
 * Camera movement patterns for extraction
 */
const CAMERA_PATTERNS = [
    { keywords: ["推", "push", "zoom in"], label: "镜头缓慢推进" },
    { keywords: ["拉", "pull", "zoom out"], label: "镜头缓慢拉远" },
    { keywords: ["摇", "pan"], label: "镜头缓慢摇动" },
    { keywords: ["移", "dolly", "truck"], label: "镜头平稳移动" },
] as const;

/**
 * Extract visual highlights from description
 * Focuses on camera movement, lighting, focus, and visual effects
 */
function extractVisualHighlights(description: string): string[] {
    const highlights: string[] = [];
    const desc = description.toLowerCase();

    // Extract camera movement details
    for (const pattern of CAMERA_PATTERNS) {
        if (pattern.keywords.some(keyword => desc.includes(keyword))) {
            highlights.push(pattern.label);
            break; // Only match first pattern
        }
    }

    // Extract lighting details
    if (desc.includes("光") || desc.includes("light")) {
        const lightMatch = description.match(/([晨午晚夜][光]?|[暖冷][色]?[调]?|[明亮暗])/);
        if (lightMatch) {
            highlights.push(`光线：${lightMatch[0]}`);
        }
    }

    // Extract focus details
    if (desc.includes("景深") || desc.includes("focus")) {
        if (desc.includes("浅") || desc.includes("shallow")) {
            highlights.push("浅景深聚焦");
        } else if (desc.includes("深") || desc.includes("deep")) {
            highlights.push("深景深展现");
        }
    }

    // Extract atmosphere/mood
    if (desc.includes("氛围") || desc.includes("atmosphere") || desc.includes("情绪")) {
        const moodMatch = description.match(/([紧张轻松愉悦期待]|[anticipation|tension|calm])/);
        if (moodMatch) {
            highlights.push(`氛围：${moodMatch[0]}`);
        }
    }

    return highlights;
}

/**
 * Action transition patterns for contrast detection
 */
const ACTION_TRANSITION_PATTERNS = [
    { keywords: ["开始", "start"], label: "动作开始" },
    { keywords: ["加速", "加快"], label: "动作加速" },
    { keywords: ["减缓", "slow"], label: "动作减缓" },
    { keywords: ["完成"], label: "动作完成" },
] as const;

/**
 * Build contrast description between current and previous phase
 * Emphasizes changes in action, emotion, camera, or visual elements
 */
function buildPhaseContrast(
    current: ShotTimelinePhase,
    previous: ShotTimelinePhase
): string | null {
    const contrasts: string[] = [];

    // Action contrast
    if (hasActionChange(current, previous)) {
        const actionContrast = detectActionTransition(current.action);
        if (actionContrast) {
            contrasts.push(actionContrast);
        }
    }

    // Camera contrast
    const cameraContrast = detectCameraTransition(current.cameraInfo, previous.cameraInfo);
    if (cameraContrast) {
        contrasts.push(cameraContrast);
    }

    // Scene description contrast (if significantly different)
    if (hasSceneChange(current.sceneDescription, previous.sceneDescription)) {
        contrasts.push("场景变化");
    }

    return contrasts.length > 0 ? contrasts.join("，") : null;
}

/**
 * Check if action has changed between phases
 */
function hasActionChange(
    current: ShotTimelinePhase,
    previous: ShotTimelinePhase
): boolean {
    return !!(
        current.action &&
        previous.action &&
        current.action !== previous.action
    );
}

/**
 * Detect action transition type from action description
 */
function detectActionTransition(action: string): string | null {
    const actionLower = action.toLowerCase();
    for (const pattern of ACTION_TRANSITION_PATTERNS) {
        if (pattern.keywords.some(keyword => actionLower.includes(keyword))) {
            return pattern.label;
        }
    }
    return null;
}

/**
 * Detect camera transition between phases
 */
function detectCameraTransition(
    current: string,
    previous: string
): string | null {
    if (current === previous) {
        return null;
    }

    const currentCam = current.toLowerCase();
    const previousCam = previous.toLowerCase();
    const isPreviousStatic = previousCam.includes("固定");
    const isCurrentStatic = currentCam.includes("固定");

    if (isPreviousStatic && !isCurrentStatic) {
        return "镜头开始运动";
    }
    if (!isPreviousStatic && isCurrentStatic) {
        return "镜头静止";
    }

    return null;
}

/**
 * Check if scene has significantly changed
 */
function hasSceneChange(
    current: string | undefined,
    previous: string | undefined
): boolean {
    if (!current || !previous || current.length === 0 || previous.length === 0) {
        return false;
    }

    const similarity = calculateSimilarity(current, previous);
    return similarity < SCENE_SIMILARITY_THRESHOLD;
}

/**
 * Simple similarity calculation between two strings
 * Returns a value between 0 and 1
 */
function calculateSimilarity(str1: string, str2: string): number {
    const words1 = str1.split(/[\s，。、]+/);
    const words2 = str2.split(/[\s，。、]+/);
    const set1 = new Set(words1);
    const set2 = new Set(words2);
    
    const intersection = new Set([...set1].filter(x => set2.has(x)));
    const union = new Set([...set1, ...set2]);
    
    return union.size > 0 ? intersection.size / union.size : 0;
}

/**
 * Camera extraction patterns from description
 */
const CAMERA_EXTRACTION_PATTERNS = [
    { keyword: "zoom", result: "35mm, slow zoom" },
    { keyword: "pan", result: "35mm, slow pan" },
    { keyword: "dolly", result: "35mm, slow dolly" },
    { keyword: "push", result: "35mm, slow push-in" },
] as const;

/**
 * Extract camera info from phase description or use default
 */
export function extractCameraInfo(phase: ShotTimelinePhase): string {
    if (phase.cameraInfo) {
        return phase.cameraInfo;
    }

    // Try to extract from description
    const desc = phase.description.toLowerCase();
    for (const pattern of CAMERA_EXTRACTION_PATTERNS) {
        if (desc.includes(pattern.keyword)) {
            return pattern.result;
        }
    }

    return DEFAULT_CAMERA_INFO;
}

/**
 * Build detailed description combining all phase elements
 */
export function buildDetailedDescription(phase: ShotTimelinePhase): string {
    const parts: string[] = [];

    if (phase.sceneDescription) {
        parts.push(phase.sceneDescription);
    }

    if (phase.action) {
        parts.push(phase.action);
    }

    if (phase.dialogue) {
        parts.push(`Dialogue: ${phase.dialogue}`);
    }

    if (phase.narration) {
        parts.push(`Narration: ${phase.narration}`);
    }

    return parts.join(". ");
}

/**
 * Get default label for a phase
 */
export function getDefaultLabel(index: number, total: number): string {
    const phaseNumber = index + 1;
    if (index === 0) {
        return `Phase ${phaseNumber} - Opening`;
    } else if (index === total - 1) {
        return `Phase ${phaseNumber} - Closing`;
    } else if (index === Math.floor(total / 2)) {
        return `Phase ${phaseNumber} - Transition`;
    }
    return `Phase ${phaseNumber}`;
}

/**
 * Get default purpose for a phase
 */
export function getDefaultPurpose(index: number, total: number): string {
    if (index === 0) {
        return "establish setting and tone";
    } else if (index === total - 1) {
        return "complete the action sequence";
    } else {
        return "show key transition moment";
    }
}
