import { PanelData } from "@/types/episode";

// ============================================================================
// Subtitle Generation
// ============================================================================

export function generateSrtContent(panels: PanelData[]): string {
    let srt = "";
    let currentTime = 0;
    let counter = 1;

    panels.forEach((panel) => {
        const duration = panel.videoDuration || 5;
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

export function generateTextSubtitles(panels: PanelData[]): string {
    return panels
        .map((p, i) => `Panel ${i + 1}:\n${p.dialogue || p.narration || "(No text)"}\n`)
        .join("\n");
}
