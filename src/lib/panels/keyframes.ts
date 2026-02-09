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
                action: frame.action,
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
    finalEndImageUrl?: string | null,
    nextPanelImageUrl?: string | null
): KeyframeSegment[] {
    if (!startImageUrl) return [];
    const totalDuration = Math.max(0, durationSec);
    const normalized = normalizePanelKeyframes(keyframes, totalDuration)
        .filter((frame) => frame.timeRatio > 0 && frame.timeRatio <= 1);

    if (normalized.length === 0 || totalDuration === 0) return [];

    // 检查是否有显式尾帧（timeRatio >= 1 的关键帧）
    const lastKeyframe = normalized.length > 0 ? normalized[normalized.length - 1] : null;
    const isLastKeyframeEndFrame = lastKeyframe && lastKeyframe.timeRatio >= 0.999;

    const segments: KeyframeSegment[] = [];
    let prevRatio = 0;
    let prevImageUrl = startImageUrl;

    for (const frame of normalized) {
        const segmentDurationRaw = (frame.timeRatio - prevRatio) * totalDuration;
        if (segmentDurationRaw <= 0) {
            prevRatio = frame.timeRatio;
            prevImageUrl = frame.imageUrl;
            continue;
        }
        const segmentDuration = segmentDurationRaw;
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
        const segmentDuration = remainingRatio * totalDuration;

        // 确定最后一个段的 endImageUrl
        // 优先级：1. 显式尾帧（关键帧中 timeRatio >= 1） 2. nextPanelImageUrl 3. finalEndImageUrl
        let endImageUrl: string | undefined;
        if (isLastKeyframeEndFrame && lastKeyframe) {
            // 使用显式尾帧
            endImageUrl = lastKeyframe.imageUrl;
        } else if (nextPanelImageUrl) {
            // 使用下一个分镜的首帧
            endImageUrl = nextPanelImageUrl;
        } else {
            // 使用 finalEndImageUrl（向后兼容）
            endImageUrl = finalEndImageUrl || undefined;
        }

        segments.push({
            startRatio: prevRatio,
            endRatio: 1,
            startImageUrl: prevImageUrl,
            endImageUrl,
            durationSec: Number(segmentDuration.toFixed(2)),
        });
    }

    return segments;
}

export function getPanelEndFrame(
    keyframes: string | PanelKeyframe[] | null | undefined,
    nextPanelImageUrl?: string | null
): string | null {
    const frames = parsePanelKeyframes(keyframes);
    if (frames.length === 0) {
        return nextPanelImageUrl || null;
    }

    // 1. Check for explicit end frame (timeRatio >= 0.99)
    const endFrame = frames.find(f => f.timeRatio >= 0.99 && f.imageUrl);
    if (endFrame) {
        return endFrame.imageUrl;
    }

    // 2. Next Panel Image (if available) - Standard behavior for flow continuity
    if (nextPanelImageUrl) {
        return nextPanelImageUrl;
    }

    // 3. Fallback: Last Keyframe with image
    // Sort descending by timeRatio just in case
    frames.sort((a, b) => b.timeRatio - a.timeRatio);
    const lastValidFrame = frames.find(f => f.imageUrl);

    return lastValidFrame ? lastValidFrame.imageUrl : null;
}

/**
 * Determines the best image to showcase mainly as the "Start Frame" of the panel.
 * Priority: 
 * 1. panel.imageUrl (Primary)
 * 2. panel.keyframes[0].imageUrl (First keyframe)
 * 3. panel.shotTimelineGridImageUrl (Timeline grid)
 */
export function getPanelStartFrame(panel: {
    imageUrl?: string | null;
    keyframes?: string | PanelKeyframe[] | null;
    shotTimelineGridImageUrl?: string | null;
}): string | null {
    // 1. Direct Image
    if (panel.imageUrl) return panel.imageUrl;

    // 2. First Keyframe
    const frames = parsePanelKeyframes(panel.keyframes);
    if (frames.length > 0) {
        // parsePanelKeyframes sorts by timeRatio ascending already!
        // We want the earliest one (start)
        if (frames[0].imageUrl) return frames[0].imageUrl;
    }

    // 3. Timeline Grid
    if (panel.shotTimelineGridImageUrl) {
        return panel.shotTimelineGridImageUrl;
    }

    return null;
}
