import { useCallback } from "react";

export const TARGET_WIDTH = 1200;
export const MIN_PX_PER_SECOND = 20;
export const MAX_PX_PER_SECOND = 150;
export const DEFAULT_PX_PER_SECOND = 40;

function clamp(val: number, min: number, max: number) {
    return Math.min(Math.max(val, min), max);
}

export function useTimelineZoom(totalDuration: number) {
    const pxPerSecond = totalDuration > 0
        ? clamp(TARGET_WIDTH / totalDuration, MIN_PX_PER_SECOND, MAX_PX_PER_SECOND)
        : DEFAULT_PX_PER_SECOND;

    const timeToPixels = useCallback((seconds: number) => {
        return seconds * pxPerSecond;
    }, [pxPerSecond]);

    return {
        pxPerSecond,
        timeToPixels,
        constants: {
            TARGET_WIDTH,
            MIN: MIN_PX_PER_SECOND,
            MAX: MAX_PX_PER_SECOND,
            DEFAULT: DEFAULT_PX_PER_SECOND
        }
    };
}
