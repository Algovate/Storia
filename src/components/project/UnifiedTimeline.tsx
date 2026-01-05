"use client";

import { useRef, useEffect, useMemo, Fragment } from "react";
import { cn } from "@/lib/utils";
import type { Panel } from "@/types/project";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";
import { calculatePanelTimeline } from "@/lib/timelineConfig";

const MIN_PANEL_WIDTH = 64;
const MIN_SEGMENT_WIDTH = 12;
const MIN_PX_PER_SECOND = 12;
const MAX_PX_PER_SECOND = 48;
const TARGET_WIDTH = 960;
const DEFAULT_PX_PER_SECOND = 24;
const CARD_HEIGHT = 112; // h-28
const CONNECTOR_Y = CARD_HEIGHT + 6;
const LANE_HEIGHT = CONNECTOR_Y + 12;

const MOOD_LABELS: Record<string, { label: string; tooltip: string }> = {
    tense: { label: "紧张", tooltip: "紧张 (tense)" },
    epic: { label: "史诗", tooltip: "史诗 (epic)" },
    calm: { label: "平静", tooltip: "平静 (calm)" },
    sad: { label: "悲伤", tooltip: "悲伤 (sad)" },
    mysterious: { label: "神秘", tooltip: "神秘 (mysterious)" },
};

function clamp(value: number, min: number, max: number) {
    return Math.min(max, Math.max(min, value));
}

interface UnifiedTimelineProps {
    panels: Panel[];
    selectedIndex: number;
    onSelect: (index: number) => void;
    isGenerating?: boolean;
    regeneratingPanelId?: string | null;
    className?: string;
    onReorder?: (newOrder: Panel[]) => void;
    // Batch selection
    isBatchMode?: boolean;
    selectedPanelIds?: Set<string>;
    onToggleSelect?: (panelId: string) => void;
    audioDirectorPlan?: AudioDirectorPlan | string | null;
    videoModel?: string;
}

import { TimelineItem } from "@/components/project/unified-timeline/TimelineItem";
import { TimelineConnector } from "@/components/project/unified-timeline/TimelineConnector";

export function UnifiedTimeline({
    panels,
    selectedIndex,
    onSelect,
    isGenerating = false,
    regeneratingPanelId = null,
    className,
    onReorder,
    isBatchMode = false,
    selectedPanelIds = new Set(),
    onToggleSelect,
    audioDirectorPlan,
    videoModel,
}: UnifiedTimelineProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const selectedItemRef = useRef<HTMLDivElement>(null);
    const dragStartIndex = useRef<number | null>(null);
    const dragOverIndex = useRef<number | null>(null);

    // Auto-scroll to selected item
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

    if (panels.length === 0) {
        return (
            <div className={cn("flex items-center justify-center p-8 text-muted-foreground/50", className)}>
                <p className="text-xs font-medium">暂无分镜</p>
            </div>
        );
    }

    const panelTimelines = useMemo(() => {
        let previousEnd = 0;
        return panels.map((panel, index) => {
            const computed = calculatePanelTimeline(
                index,
                previousEnd,
                panel.rhythmTag,
                panel.videoDuration ?? null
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

    const totalDuration = panelTimelines.length > 0 ? panelTimelines[panelTimelines.length - 1].end : 0;
    const pixelsPerSecond = totalDuration > 0
        ? clamp(TARGET_WIDTH / totalDuration, MIN_PX_PER_SECOND, MAX_PX_PER_SECOND)
        : DEFAULT_PX_PER_SECOND;
    const baseWidth = Math.max(totalDuration * pixelsPerSecond, panels.length * MIN_PANEL_WIDTH);
    const timeToPixels = (time: number) => time * pixelsPerSecond;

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

    const segmentMeta = (() => {
        if (!parsedAudioPlan?.segments?.length) return [];
        const indexById = new Map(panels.map((panel, index) => [panel.id, index]));
        return parsedAudioPlan.segments
            .map(segment => {
                const startIndex = indexById.get(segment.startPanelId);
                const endIndex = indexById.get(segment.endPanelId);
                if (startIndex === undefined || endIndex === undefined) return null;
                const start = Math.min(startIndex, endIndex);
                const end = Math.max(startIndex, endIndex);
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
            .filter(Boolean) as Array<AudioDirectorPlan["segments"][number] & {
                startIndex: number;
                endIndex: number;
                length: number;
                startTime: number;
                endTime: number;
            }>;
    })();

    const moodColors: Record<string, string> = {
        tense: "bg-rose-200/80 text-rose-700",
        epic: "bg-amber-200/80 text-amber-700",
        calm: "bg-blue-200/80 text-blue-700",
        sad: "bg-slate-200/80 text-slate-700",
        mysterious: "bg-zinc-200/80 text-zinc-700",
    };

    return (
        <div
            ref={containerRef}
            className={cn(
                "overflow-x-auto scrollbar-thin scrollbar-thumb-muted-foreground/10 hover:scrollbar-thumb-muted-foreground/30 scrollbar-track-transparent min-h-[80px]",
                className
            )}
        >
            <div className="flex min-w-full w-max flex-col justify-center gap-1.5 p-1.5">
                {segmentMeta.length > 0 && (
                    <div className="relative h-7 px-1 overflow-visible z-10" style={{ minWidth: baseWidth }}>
                        {segmentMeta.map(segment => {
                            const startPx = timeToPixels(segment.startTime);
                            const endPx = timeToPixels(segment.endTime);
                            const widthPx = Math.max(MIN_SEGMENT_WIDTH, endPx - startPx);
                            return (
                                <div
                                    key={segment.segmentId}
                                    className={cn(
                                        "absolute top-0 bottom-0 rounded-md px-2 py-0.5 text-[10px] font-medium whitespace-nowrap cursor-pointer hover:opacity-80 transition-opacity group",
                                        moodColors[segment.mood] || "bg-muted/60 text-muted-foreground"
                                    )}
                                    style={{ left: startPx, width: widthPx }}
                                    onClick={() => onSelect(segment.startIndex)}
                                    aria-label={`跳转到分段起点 #${segment.startIndex + 1}`}
                                >
                                    {MOOD_LABELS[segment.mood]?.label ?? segment.mood}
                                    <div className="pointer-events-none absolute left-0 top-full mt-1 hidden w-max max-w-[200px] rounded-md border bg-background px-2 py-1 text-[10px] text-foreground shadow-lg group-hover:block z-30">
                                        <div className="font-medium">{MOOD_LABELS[segment.mood]?.tooltip ?? segment.mood}</div>
                                        <div className="text-muted-foreground">#${segment.startIndex + 1} - #{segment.endIndex + 1}</div>
                                        <div className="text-muted-foreground">{segment.bpmRange?.[0]}-{segment.bpmRange?.[1]} BPM · 能量 {segment.energy}</div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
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
                                        draggable={!!onReorder && !isGenerating}
                                        onDragStart={() => {
                                            if (onReorder) dragStartIndex.current = index;
                                        }}
                                        onDragOver={(e) => {
                                            if (onReorder && dragStartIndex.current !== null) {
                                                e.preventDefault();
                                                dragOverIndex.current = index;
                                            }
                                        }}
                                        onDragEnd={() => {
                                            if (onReorder && dragStartIndex.current !== null && dragOverIndex.current !== null) {
                                                const startIdx = dragStartIndex.current;
                                                const endIdx = dragOverIndex.current;

                                                if (startIdx !== endIdx) {
                                                    const newPanels = [...panels];
                                                    const [removed] = newPanels.splice(startIdx, 1);
                                                    newPanels.splice(endIdx, 0, removed);
                                                    onReorder(newPanels);
                                                }

                                                dragStartIndex.current = null;
                                                dragOverIndex.current = null;
                                            }
                                        }}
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
