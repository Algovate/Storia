"use client";

import { useRef, useEffect, Fragment, useMemo } from "react";
import { cn } from "@/lib/infra/utils";
import type { Panel } from "@/types/episode";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";
import { usePanelDragAndDrop } from "@/hooks/panels/usePanelDragAndDrop";

// Local imports
import { TimelineItem } from "./components/TimelineItem";
import { TimelineConnector } from "./components/TimelineConnector";
import { TimelineSegment } from "./components/TimelineSegment";
import { useTimelineZoom } from "./hooks/useTimelineZoom";
import { useTimelinePlayback } from "./hooks/useTimelinePlayback";
import { usePanelTimelines } from "./hooks/usePanelTimelines";
import { useAudioSegments } from "./hooks/useAudioSegments";
import { LANE_HEIGHT, CONNECTOR_Y, MIN_PANEL_WIDTH, MIN_SEGMENT_WIDTH } from "./constants";

// ============================================================================
// Props
// ============================================================================

interface UnifiedTimelineProps {
    panels: Panel[];
    selectedIndex: number;
    onSelect: (index: number) => void;
    onReorder?: (panels: Panel[]) => void;
    isGenerating?: boolean;
    videoModel?: string;
    isBatchMode?: boolean;
    selectedPanelIds?: Set<string>;
    onToggleSelect?: (id: string) => void;
    audioDirectorPlan?: AudioDirectorPlan | string | null;
    regeneratingPanelId?: string | null;
    className?: string;
}

export function UnifiedTimeline({
    panels,
    selectedIndex,
    onSelect,
    onReorder,
    isGenerating = false,
    videoModel,
    isBatchMode = false,
    selectedPanelIds = new Set(),
    onToggleSelect,
    audioDirectorPlan,
    regeneratingPanelId,
    className,
}: UnifiedTimelineProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const selectedItemRef = useRef<HTMLDivElement>(null);

    // 1. Logic Helpers & Hooks
    const { getDragProps } = usePanelDragAndDrop({
        panels,
        onReorder,
        isDisabled: isGenerating,
    });

    const panelTimelines = usePanelTimelines(panels);
    const segmentMeta = useAudioSegments(audioDirectorPlan, panels, panelTimelines);
    const { playingSegmentId, handlePlayPreview } = useTimelinePlayback(panels);

    // 2. Zoom & Layout Metrics
    const totalDuration = useMemo(() =>
        panelTimelines.length > 0 ? panelTimelines[panelTimelines.length - 1].end : 0
        , [panelTimelines]);

    const { pxPerSecond, timeToPixels } = useTimelineZoom(totalDuration);

    const baseWidth = useMemo(() =>
        Math.max(totalDuration * pxPerSecond, panels.length * MIN_PANEL_WIDTH)
        , [totalDuration, pxPerSecond, panels.length]);

    // 3. Auto-scroll to selected item
    useEffect(() => {
        if (selectedItemRef.current && containerRef.current) {
            const container = containerRef.current;
            const item = selectedItemRef.current;
            const containerRect = container.getBoundingClientRect();
            const itemRect = item.getBoundingClientRect();

            if (itemRect.left < containerRect.left || itemRect.right > containerRect.right) {
                item.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
            }
        }
    }, [selectedIndex]);

    // Render
    return (
        <div
            ref={containerRef}
            className={cn(
                "overflow-x-auto scrollbar-thin scrollbar-thumb-muted-foreground/10 hover:scrollbar-thumb-muted-foreground/30 scrollbar-track-transparent min-h-[80px]",
                className
            )}
        >
            <div className="flex min-w-full w-max flex-col justify-center gap-1.5 p-1.5">
                {/* Top Lane: Audio/Mood Segments */}
                {segmentMeta.length > 0 && (
                    <div className="relative h-7 px-1 overflow-visible z-10" style={{ minWidth: baseWidth }}>
                        {segmentMeta.map(segment => {
                            const startPx = timeToPixels(segment.startTime);
                            const endPx = timeToPixels(segment.endTime);
                            const widthPx = Math.max(MIN_SEGMENT_WIDTH, endPx - startPx);

                            return (
                                <TimelineSegment
                                    key={segment.segmentId}
                                    segment={segment}
                                    isPlaying={playingSegmentId === segment.segmentId}
                                    startPx={startPx}
                                    widthPx={widthPx}
                                    onSelect={onSelect}
                                    onPlayPreview={handlePlayPreview}
                                />
                            );
                        })}
                    </div>
                )}

                {/* Bottom Lane: Panels */}
                <div className="relative" style={{ minWidth: baseWidth, minHeight: LANE_HEIGHT }}>
                    {panels.map((panel, index) => {
                        const isSelected = index === selectedIndex;
                        const isRegenerating = regeneratingPanelId === panel.id;
                        const timeline = panelTimelines[index];
                        if (!timeline) return null;

                        const startPx = timeToPixels(timeline.start);
                        const widthPx = Math.max(MIN_PANEL_WIDTH, timeToPixels(timeline.duration));
                        const nextPanel = panels[index + 1];
                        const nextTimeline = panelTimelines[index + 1];

                        return (
                            <Fragment key={panel.id}>
                                <div
                                    className="absolute"
                                    style={{ left: startPx, width: widthPx }}
                                >
                                    <TimelineItem
                                        dragRef={isSelected ? selectedItemRef : undefined}
                                        panel={panel}
                                        index={index}
                                        isSelected={isSelected}
                                        isGenerating={isGenerating}
                                        isRegenerating={isRegenerating}
                                        isBatchMode={isBatchMode}
                                        isBatchSelected={selectedPanelIds.has(panel.id)}
                                        onSelect={() => onSelect(index)}
                                        onToggleSelect={(e) => {
                                            e?.stopPropagation();
                                            if (onToggleSelect) onToggleSelect(panel.id);
                                        }}
                                        onDoubleClick={isBatchMode ? () => onSelect(index) : undefined}
                                        {...getDragProps(index)}
                                        width={widthPx}
                                        videoModel={videoModel}
                                    />
                                </div>
                                {nextPanel && nextTimeline && (
                                    <div
                                        className="absolute"
                                        style={{
                                            left: timeToPixels(timeline.end),
                                            top: CONNECTOR_Y,
                                            transform: "translate(-50%, -50%)",
                                        }}
                                    >
                                        <TimelineConnector panel={panel} nextPanel={nextPanel} />
                                    </div>
                                )}
                            </Fragment>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
