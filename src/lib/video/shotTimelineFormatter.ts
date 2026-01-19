/**
 * Shot Timeline Formatter
 * Convert ShotTimelinePhase list to professional Sora prompt format
 */

import type { ShotTimelinePhase } from "@/types/keyframes";

/**
 * Format Shot Timeline phases to professional Sora prompt format
 * Reference: docs/sora/sora.prompt (Optimized Shot List format)
 */
export function formatShotTimeline(
    phases: ShotTimelinePhase[]
): string {
    if (!phases || phases.length === 0) {
        return "";
    }

    const lines: string[] = [];

    for (const phase of phases) {
        // Format: "0.00–2.40 — "Arrival Drift" (32 mm, shoulder-mounted slow dolly left)"
        // Format: "0.00–2.40 — "Arrival Drift" (32 mm, shoulder-mounted slow dolly left)"
//FIXME
        // const timeRange = `${phase.startTime.toFixed(2)}–${phase.endTime.toFixed(2)}`;
        const timeRange = '';
        // Format: "0.00–2.40 — [C01] (32 mm, shoulder-mounted slow dolly left)"
        // User request: No label text, just the ID

        // Add Grid Image Reference [C0N] as the primary label
        const gridIndex = phases.indexOf(phase) + 1;
        const gridRef = `[C${String(gridIndex).padStart(2, '0')}]`;

        const cameraInfo = phase.cameraInfo || "35mm, static";

        // lines.push(`${timeRange} — "${gridRef}" (${cameraInfo})`);
        lines.push(`(${cameraInfo})`);

        // Add detailed description
        // Combine sceneDescription, action, dialogue, narration into a comprehensive description
        const descriptionParts: string[] = [];

        if (phase.sceneDescription) {
            descriptionParts.push(phase.sceneDescription);
        }

        if (phase.action) {
            descriptionParts.push(phase.action);
        }

        // Add camera, lighting, and visual details from description if available
        if (phase.description && phase.description !== phase.sceneDescription && phase.description !== phase.action) {
            descriptionParts.push(phase.description);
        }

        if (phase.dialogue) {
            descriptionParts.push(`Dialogue: ${phase.dialogue}`);
        }

        if (phase.narration) {
            descriptionParts.push(`Narration: ${phase.narration}`);
        }

        const fullDescription = descriptionParts.join(". ");

        if (fullDescription) {
            lines.push(fullDescription);
        }

        // User request: No purpose line
        // if (phase.purpose) {
        //     lines.push(`Purpose: ${phase.purpose}`);
        // }

        // Add blank line between phases
        lines.push("");
    }

    return lines.join("\n").trim();
}

/**
 * Extract camera info from phase description or use default
 */
export function extractCameraInfo(phase: ShotTimelinePhase): string {
    if (phase.cameraInfo) {
        return phase.cameraInfo;
    }

    // Try to extract from description
    const desc = phase.description.toLowerCase();
    if (desc.includes("zoom")) {
        return "35mm, slow zoom";
    } else if (desc.includes("pan")) {
        return "35mm, slow pan";
    } else if (desc.includes("dolly")) {
        return "35mm, slow dolly";
    } else if (desc.includes("push")) {
        return "35mm, slow push-in";
    }

    return "35mm, static";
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
