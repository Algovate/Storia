"use client";

import { useRef, useEffect, Fragment } from "react";
import { cn } from "@/lib/utils";
import type { Panel } from "@/types/project";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";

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
                return {
                    ...segment,
                    startIndex: start,
                    endIndex: end,
                    length: end - start + 1,
                };
            })
            .filter(Boolean) as Array<AudioDirectorPlan["segments"][number] & {
                startIndex: number;
                endIndex: number;
                length: number;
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
                    <div className="flex w-full items-center gap-1.5 px-1">
                        {segmentMeta.map(segment => (
                            <div
                                key={segment.segmentId}
                                className={cn(
                                    "relative rounded-md px-2 py-0.5 text-[10px] font-medium whitespace-nowrap cursor-pointer hover:opacity-80 transition-opacity group",
                                    moodColors[segment.mood] || "bg-muted/60 text-muted-foreground"
                                )}
                                style={{ flexGrow: segment.length }}
                                onClick={() => onSelect(segment.startIndex)}
                                aria-label={`跳转到分段起点 #${segment.startIndex + 1}`}
                            >
                                {segment.mood}
                                <div className="pointer-events-none absolute left-0 top-full mt-1 hidden w-max max-w-[200px] rounded-md border bg-background px-2 py-1 text-[10px] text-foreground shadow-lg group-hover:block">
                                    <div className="font-medium">{segment.mood}</div>
                                    <div className="text-muted-foreground">#${segment.startIndex + 1} - #{segment.endIndex + 1}</div>
                                    <div className="text-muted-foreground">{segment.bpmRange?.[0]}-{segment.bpmRange?.[1]} BPM · 能量 {segment.energy}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
                <div className="flex min-w-full w-max justify-center items-center gap-1.5">
                    {panels.map((panel, index) => {
                        const isSelected = index === selectedIndex;
                        const isRegenerating = regeneratingPanelId === panel.id;

                        // Connector Logic
                        const nextPanel = panels[index + 1];

                        return (
                            <Fragment key={panel.id}>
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
                                />
                                <TimelineConnector panel={panel} nextPanel={nextPanel} />
                            </Fragment>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
