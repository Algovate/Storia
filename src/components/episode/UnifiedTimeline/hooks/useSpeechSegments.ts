import { useMemo } from "react";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";
import type { Panel } from "@/types/episode";
import type { SpeechSegmentMeta } from "../types";
import type { PanelTimeline } from "./usePanelTimelines";
import { mergePlanWithPanelUpdates } from "@/lib/audio/panelPlanUtils";

export function useSpeechSegments(
    audioDirectorPlan: AudioDirectorPlan | string | null | undefined,
    panels: Panel[],
    panelTimelines: PanelTimeline[]
) {
    return useMemo((): SpeechSegmentMeta[] => {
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

        if (!parsedAudioPlan?.speechTracks?.length) return [];

        const indexById = new Map(panels.map((panel, index) => [panel.id, index]));



        // Merge tracks with latest panel data (soundDesignSpec)
        const mergedTracks = mergePlanWithPanelUpdates(parsedAudioPlan, panels);

        return mergedTracks
            .map(track => {
                const startIndex = indexById.get(track.startPanelId);
                // For speech tracks, endPanelId is optional. If missing, it defaults to startPanelId.
                const fallbackEndIndex = startIndex;
                let endIndex = track.endPanelId ? indexById.get(track.endPanelId) : fallbackEndIndex;

                if (startIndex === undefined) return null;
                if (endIndex === undefined) endIndex = startIndex;

                const start = Math.min(startIndex, endIndex);
                const end = Math.max(startIndex, endIndex);

                // Safety check for indices
                if (start >= panelTimelines.length || end >= panelTimelines.length) return null;

                const startTimeline = panelTimelines[start];
                const endTimeline = panelTimelines[end];

                if (!startTimeline || !endTimeline) return null;

                // Speech tracks might have their own duration and offset (startTime).
                // However, for the "blocks" visualization, ensuring they span the panels they cover is useful.
                // If the track has explicit startTime (relative to panel start) and duration, maybe use that?
                // The current requirement says: "Display segments as 'blocks' spanning their startPanelIndex to endPanelIndex."

                // Let's stick to the panel span for now, simplified.
                // Or if we want better precision:
                // Global Start Time = startTimeline.start + (track.startTime || 0)
                // Global End Time = Global Start Time + (track.duration || (endTimeline.end - startTimeline.start))

                // But let's stick to the "BGM segment" style logic first: span the panels.

                return {
                    id: track.id,
                    type: track.type,
                    text: track.text,
                    speakerName: track.speakerName,
                    startPanelId: track.startPanelId,
                    endPanelId: track.endPanelId,
                    status: track.status,
                    audioUrl: track.audioUrl,

                    startIndex: start,
                    endIndex: end,
                    startTime: startTimeline.start, // Simplified: starts at panel start
                    endTime: endTimeline.end,       // Simplified: ends at panel end
                    duration: endTimeline.end - startTimeline.start
                } as SpeechSegmentMeta;
            })
            .filter((s): s is SpeechSegmentMeta => s !== null);
    }, [audioDirectorPlan, panels, panelTimelines]);
}
