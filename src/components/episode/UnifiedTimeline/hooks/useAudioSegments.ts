import { useMemo } from "react";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";
import type { Panel } from "@/types/episode";
import type { SegmentMeta } from "../types";
import type { PanelTimeline } from "./usePanelTimelines";

export function useAudioSegments(
    audioDirectorPlan: AudioDirectorPlan | string | null | undefined,
    panels: Panel[],
    panelTimelines: PanelTimeline[]
) {
    return useMemo((): SegmentMeta[] => {
        const parsedAudioPlan = (() => {
            if (!audioDirectorPlan) return null;
            if (typeof audioDirectorPlan === "string") {
                try {
                    return JSON.parse(audioDirectorPlan) as AudioDirectorPlan;
                } catch {
                    return null;
                }
            }
            return audioDirectorPlan;
        })();

        if (!parsedAudioPlan?.segments?.length) return [];

        const indexById = new Map(panels.map((panel, index) => [panel.id, index]));

        return parsedAudioPlan.segments
            .map(segment => {
                const startIndex = indexById.get(segment.startPanelId);
                const endIndex = indexById.get(segment.endPanelId);
                if (startIndex === undefined || endIndex === undefined) return null;

                const start = Math.min(startIndex, endIndex);
                const end = Math.max(startIndex, endIndex);

                // Safety check for indices
                if (start >= panelTimelines.length || end >= panelTimelines.length) return null;

                const startTimeline = panelTimelines[start];
                const endTimeline = panelTimelines[end];

                if (!startTimeline || !endTimeline) return null;

                return {
                    ...segment,
                    startIndex: start,
                    endIndex: end,
                    length: end - start + 1,
                    startTime: startTimeline.start,
                    endTime: endTimeline.end,
                };
            })
            // Explicit generic to match the type requirements for filter(Boolean)
            .filter((s): s is SegmentMeta => s !== null);
    }, [audioDirectorPlan, panels, panelTimelines]);
}
