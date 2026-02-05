import { PanelData } from "@/types/episode";

// ============================================================================
// Subtitle Generation
// ============================================================================

/**
 * Generate SRT (SubRip) subtitle file content from panels
 * Creates time-synchronized subtitles based on panel video durations
 * @param panels Panel data with dialogue/narration and video durations
 * @returns SRT format string with subtitle entries
 */
export function generateSrtContent(panels: PanelData[]): string {
    let srt = "";
    let currentTime = 0;
    let counter = 1;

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
    const date = new Date(0);
    date.setMilliseconds(seconds * 1000);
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
