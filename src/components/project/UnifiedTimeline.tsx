"use client";

import { useRef, useEffect } from "react";
import Image from "next/image";
import { Music, Video, Check, AlertCircle, Loader2, CheckCircle2, XCircle, CheckSquare, Square } from "lucide-react";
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
                "flex gap-3 p-4 overflow-x-auto scrollbar-thin scrollbar-thumb-muted-foreground/10 hover:scrollbar-thumb-muted-foreground/30 scrollbar-track-transparent items-center min-h-[120px]",
                className
            )}
        >
            {panels.map((panel, index) => {
                const isSelected = index === selectedIndex;
                const isRegenerating = regeneratingPanelId === panel.id;

                return (
                    <TimelineItem
                        key={panel.id}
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
                );
            })}
        </div>
    );
}
