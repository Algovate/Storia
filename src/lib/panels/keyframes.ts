import type { PanelKeyframe } from "@/types/keyframes";

function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

export function createKeyframeId(): string {
    const rand = Math.random().toString(36).slice(2, 8);
    return `kf_${Date.now().toString(36)}_${rand}`;
}

export function parsePanelKeyframes(
    raw: string | PanelKeyframe[] | null | undefined
): PanelKeyframe[] {
    if (!raw) return [];
    try {
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (!Array.isArray(parsed)) return [];
        return normalizePanelKeyframes(parsed);
    } catch {
        return [];
    }
}

export function normalizePanelKeyframes(
    frames: PanelKeyframe[],
    durationSec?: number
): PanelKeyframe[] {
    const normalized = frames
        .map((frame) => {
            if (!frame || typeof frame.imageUrl !== "string") return null;
            const ratioFromTime = typeof frame.timeSec === "number" && durationSec
                ? frame.timeSec / durationSec
                : undefined;
            const rawRatio = typeof frame.timeRatio === "number"
                ? frame.timeRatio
                : ratioFromTime;
            if (typeof rawRatio !== "number" || Number.isNaN(rawRatio)) return null;
            const timeRatio = clamp(rawRatio, 0, 1);
            const timeSec = durationSec
                ? Number((timeRatio * durationSec).toFixed(2))
                : (typeof frame.timeSec === "number" ? frame.timeSec : undefined);
            return {
                id: frame.id || createKeyframeId(),
                timeRatio,
                timeSec,
                imageUrl: frame.imageUrl,
                label: frame.label,
                note: frame.note,
            };
        })
        .filter((frame): frame is NonNullable<typeof frame> => !!frame);

    normalized.sort((a, b) => a.timeRatio - b.timeRatio);
    return normalized;
}

export function serializePanelKeyframes(frames: PanelKeyframe[]): string | null {
    if (!frames || frames.length === 0) return null;
    return JSON.stringify(frames);
}

export interface KeyframeSegment {
    startRatio: number;
    endRatio: number;
    startImageUrl: string;
    endImageUrl?: string;
    durationSec: number;
}

export function buildKeyframeSegments(
    startImageUrl: string | null,
    keyframes: PanelKeyframe[],
    durationSec: number,
    finalEndImageUrl?: string | null
): KeyframeSegment[] {
    if (!startImageUrl) return [];
    const totalDuration = Math.max(0, durationSec);
    const normalized = normalizePanelKeyframes(keyframes, totalDuration)
        .filter((frame) => frame.timeRatio > 0 && frame.timeRatio <= 1);

    if (normalized.length === 0 || totalDuration === 0) return [];

    const segments: KeyframeSegment[] = [];
    let prevRatio = 0;
    let prevImageUrl = startImageUrl;

    for (const frame of normalized) {
        const segmentDuration = Math.max(0.1, (frame.timeRatio - prevRatio) * totalDuration);
        segments.push({
            startRatio: prevRatio,
            endRatio: frame.timeRatio,
            startImageUrl: prevImageUrl,
            endImageUrl: frame.imageUrl,
            durationSec: Number(segmentDuration.toFixed(2)),
        });
        prevRatio = frame.timeRatio;
        prevImageUrl = frame.imageUrl;
    }

    const remainingRatio = 1 - prevRatio;
    if (remainingRatio > 0.001) {
        const segmentDuration = Math.max(0.1, remainingRatio * totalDuration);
        segments.push({
            startRatio: prevRatio,
            endRatio: 1,
            startImageUrl: prevImageUrl,
            endImageUrl: finalEndImageUrl || undefined,
            durationSec: Number(segmentDuration.toFixed(2)),
        });
    }

    return segments;
}
