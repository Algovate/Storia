"use client";

import { useRef, useEffect, Fragment } from "react";
import { cn } from "@/lib/utils";
import type { Panel } from "@/types/project";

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

    return (
        <div
            ref={containerRef}
            className={cn(
                "overflow-x-auto scrollbar-thin scrollbar-thumb-muted-foreground/10 hover:scrollbar-thumb-muted-foreground/30 scrollbar-track-transparent min-h-[80px]",
                className
            )}
        >
            <div className="flex min-w-full w-max justify-center items-center gap-1.5 p-1.5">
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
    );
}
