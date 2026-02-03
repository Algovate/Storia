import { useMemo } from "react";
import type { Panel } from "@/types/episode";
import { calculatePanelTimeline } from "@/lib/config/timeline";

export interface PanelTimeline {
    panelId: string;
    start: number;
    duration: number;
    end: number;
}

export function usePanelTimelines(panels: Panel[]) {
    return useMemo(() => {
        let previousEnd = 0;
        return panels.map((panel, index) => {
            const targetDuration = panel.targetVideoDuration ?? null;
            const actualDuration = panel.videoDuration ?? null;
            const timelineDuration = actualDuration ?? targetDuration ?? null;
            const computed = calculatePanelTimeline(
                index,
                previousEnd,
                panel.rhythmTag,
                timelineDuration
            );
            const start = panel.timelineStart ?? computed.timelineStart;
            const duration = computed.duration;
            const end = start + duration;
            previousEnd = Math.max(previousEnd, end);

            return {
                panelId: panel.id,
                start,
                duration,
                end,
            };
        });
    }, [panels]);
}
