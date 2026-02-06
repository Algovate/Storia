/**
 * Timeline Utilities
 * Centralized helpers for time value normalization and validation
 */

/**
 * Normalizes optional time values to numbers
 * @param time - Optional time value in seconds
 * @param defaultValue - Default value if time is undefined (default: 0)
 * @returns Normalized time value
 */
export function normalizeTime(time: number | undefined, defaultValue: number = 0): number {
    return time ?? defaultValue;
}

/**
 * Normalizes a track's timing properties
 * Ensures startTime and duration are always numbers
 */
export function normalizeTrackTiming<T extends { startTime?: number; duration?: number }>(
    track: T
): T & { startTime: number; duration: number } {
    return {
        ...track,
        startTime: normalizeTime(track.startTime),
        duration: normalizeTime(track.duration, 1.0)
    };
}

/**
 * Calculates the end time of a track
 */
export function getTrackEndTime(track: { startTime?: number; duration?: number }): number {
    return normalizeTime(track.startTime) + normalizeTime(track.duration, 1.0);
}

/**
 * Validates that a time value is within bounds
 */
export function isTimeInBounds(time: number, maxDuration: number): boolean {
    return time >= 0 && time <= maxDuration;
}
