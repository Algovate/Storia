import { PanelData } from "@/types/episode";
import { parseAudioDirectorPlan } from "./shared";

// ============================================================================
// Subtitle Generation
// ============================================================================

/**
 * Generate SRT (SubRip) subtitle file content from panels
 * Creates time-synchronized subtitles based on panel video durations
 * @param panels Panel data with dialogue/narration and video durations
 * @returns SRT format string with subtitle entries
 */
export function generateSrtContent(panels: PanelData[], audioDirectorPlan?: any): string {
    let srt = "";
    let counter = 1;

    // Priority: Use audioDirectorPlan if available (more precise timing)
    const plan = parseAudioDirectorPlan(audioDirectorPlan);

    if (plan && plan.speechTracks && Array.isArray(plan.speechTracks)) {
        // Build a map of panel start times
        let totalDuration = 0;
        const panelStartTimes = new Map<string, number>();

        panels.forEach(p => {
            panelStartTimes.set(p.id, totalDuration);
            totalDuration += (p.videoDuration || 10.0);
        });

        plan.speechTracks.forEach((track: any) => {
            if (!track.text) return;

            const panelStart = panelStartTimes.get(track.startPanelId);
            if (panelStart === undefined) return;

            const startTime = panelStart + (track.startTime || 0);
            const duration = track.duration || 3.0; // Default if missing
            const endTime = startTime + duration;

            srt += `${counter}\n`;
            srt += `${formatSrtTime(startTime)} --> ${formatSrtTime(endTime)}\n`;
            srt += `${track.text.trim()}\n\n`;
            counter++;
        });

        if (counter > 1) return srt;
    }

    // Fallback: Use panel-level dialogue
    let currentTime = 0;
    panels.forEach((panel) => {
        const duration = panel.videoDuration || 10;
        const startTime = currentTime;
        const endTime = currentTime + duration;

        const text = panel.dialogue || panel.narration;
        if (text) {
            srt += `${counter}\n`;
            srt += `${formatSrtTime(startTime)} --> ${formatSrtTime(endTime)}\n`;
            srt += `${text.trim()}\n\n`;
            counter++;
        }
        currentTime = endTime;
    });

    return srt;
}

function formatSrtTime(seconds: number): string {
    // Clamp negative time to 0 to prevent date wrap-around
    const safeSeconds = Math.max(0, seconds);
    const date = new Date(0);
    date.setMilliseconds(safeSeconds * 1000);
    const hh = pad2(date.getUTCHours());
    const mm = pad2(date.getUTCMinutes());
    const ss = pad2(date.getUTCSeconds());
    const ms = String(date.getUTCMilliseconds()).padStart(3, "0");
    return `${hh}:${mm}:${ss},${ms}`;
}

function pad2(num: number): string {
    return String(num).padStart(2, "0");
}

/**
 * Generate plain text subtitle script from panels
 * Simple text format with panel numbers and dialogue
 * @param panels Panel data with dialogue/narration
 * @returns Plain text string with panel subtitles
 */
export function generateTextSubtitles(panels: PanelData[]): string {
    return panels
        .map((p, i) => `Panel ${i + 1}:\n${p.dialogue || p.narration || "(No text)"}\n`)
        .join("\n");
}
