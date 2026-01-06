/**
 * Timeline configuration for comic panels
 * Based on PRD-0.5 Section 6.2 - 时间轴精确控制
 * 
 * Controls:
 * - Panel start time in video timeline
 * - Subtitle entry/exit points
 * - Integration with rhythm tags for auto-calculation
 */

import { getRecommendedDuration, type RhythmTag } from "./rhythmConfig";

// ============================================================================
// Timeline Configuration Interface
// ============================================================================

export interface TimelineConfig {
    /** Panel start time in video (seconds from video start) */
    timelineStart: number;
    /** Subtitle fade-in time relative to panel start (seconds) */
    subtitleInTime: number;
    /** Subtitle fade-out time relative to panel start (seconds) */
    subtitleOutTime: number;
    /** Panel duration (seconds) */
    duration: number;
}

// ============================================================================
// Default Timing Constants
// ============================================================================

/** Default delay before subtitle appears (seconds) */
export const DEFAULT_SUBTITLE_IN_DELAY = 0.3;

/** Default buffer before panel ends for subtitle fade-out (seconds) */
export const DEFAULT_SUBTITLE_OUT_BUFFER = 0.5;

/** Minimum subtitle display duration (seconds) */
export const MIN_SUBTITLE_DURATION = 1.0;

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Calculate timeline configuration for a panel
 * @param panelOrder - Panel order (0-indexed)
 * @param previousPanelEnd - End time of previous panel (0 for first panel)
 * @param rhythmTag - Rhythm tag for duration calculation
 * @param customDuration - Optional custom duration override
 * @returns Timeline configuration
 */
export function calculatePanelTimeline(
    panelOrder: number,
    previousPanelEnd: number,
    rhythmTag: RhythmTag | string | null | undefined,
    customDuration?: number | null
): TimelineConfig {
    const duration = customDuration ?? getRecommendedDuration(rhythmTag);
    const timelineStart = panelOrder === 0 ? 0 : previousPanelEnd;

    // Calculate subtitle timing
    const subtitleInTime = DEFAULT_SUBTITLE_IN_DELAY;
    const subtitleOutTime = Math.max(
        subtitleInTime + MIN_SUBTITLE_DURATION,
        duration - DEFAULT_SUBTITLE_OUT_BUFFER
    );

    return {
        timelineStart,
        subtitleInTime,
        subtitleOutTime,
        duration,
    };
}

/**
 * Calculate timeline for all panels in an episode
 * @param panels - Array of panels with rhythmTag and videoDuration
 * @returns Array of timeline configs in same order
 */
export function calculateEpisodeTimeline(
    panels: Array<{
        order: number;
        rhythmTag: string | null;
        videoDuration: number | null;
    }>
): TimelineConfig[] {
    // Sort by order
    const sortedPanels = [...panels].sort((a, b) => a.order - b.order);

    const timelines: TimelineConfig[] = [];
    let previousEnd = 0;

    for (const panel of sortedPanels) {
        const config = calculatePanelTimeline(
            panel.order,
            previousEnd,
            panel.rhythmTag,
            panel.videoDuration
        );
        timelines.push(config);
        previousEnd = config.timelineStart + config.duration;
    }

    return timelines;
}

/**
 * Get total video duration from panel timelines
 * @param timelines - Array of timeline configurations
 * @returns Total duration in seconds
 */
export function getTotalDuration(timelines: TimelineConfig[]): number {
    if (timelines.length === 0) return 0;
    const last = timelines[timelines.length - 1];
    return last.timelineStart + last.duration;
}

/**
 * Validate subtitle timing
 * @param subtitleInTime - Subtitle in time
 * @param subtitleOutTime - Subtitle out time
 * @param duration - Panel duration
 * @returns Corrected times if invalid
 */
export function validateSubtitleTiming(
    subtitleInTime: number | null | undefined,
    subtitleOutTime: number | null | undefined,
    duration: number
): { inTime: number; outTime: number } {
    let inTime = subtitleInTime ?? DEFAULT_SUBTITLE_IN_DELAY;
    let outTime = subtitleOutTime ?? (duration - DEFAULT_SUBTITLE_OUT_BUFFER);

    // Ensure in < out
    if (inTime >= outTime) {
        inTime = DEFAULT_SUBTITLE_IN_DELAY;
        outTime = duration - DEFAULT_SUBTITLE_OUT_BUFFER;
    }

    // Ensure minimum display duration
    if (outTime - inTime < MIN_SUBTITLE_DURATION) {
        outTime = inTime + MIN_SUBTITLE_DURATION;
    }

    // Clamp to panel duration
    inTime = Math.max(0, Math.min(inTime, duration - MIN_SUBTITLE_DURATION));
    outTime = Math.min(outTime, duration);

    return { inTime, outTime };
}

/**
 * Format time for display (e.g., "1:23.5")
 * @param seconds - Time in seconds
 * @returns Formatted time string
 */
export function formatTime(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0
        ? `${mins}:${secs.toFixed(1).padStart(4, '0')}`
        : `${secs.toFixed(1)}s`;
}

/**
 * Parse time from formatted string
 * @param timeString - Formatted time string
 * @returns Time in seconds
 */
export function parseTime(timeString: string): number {
    const match = timeString.match(/^(?:(\d+):)?(\d+(?:\.\d+)?)/);
    if (!match) return 0;

    const mins = match[1] ? parseInt(match[1], 10) : 0;
    const secs = parseFloat(match[2]);
    return mins * 60 + secs;
}
