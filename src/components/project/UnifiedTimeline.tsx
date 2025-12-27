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
            <div className={cn("flex items-center justify-center p-8 text-muted-foreground", className)}>
                <p className="text-sm">暂无分镜</p>
            </div>
        );
    }

    return (
        <div
            ref={containerRef}
            className={cn(
                "flex gap-2 p-3 overflow-x-auto scrollbar-thin scrollbar-thumb-muted-foreground/20",
                className
            )}
        >
            {panels.map((panel, index) => {
                const isSelected = index === selectedIndex;
                const hasImage = !!panel.imageUrl;
                const hasAudio = !!panel.audioUrl;
                const hasVideo = !!panel.videoUrl;
                const isRegenerating = regeneratingPanelId === panel.id;
                const isPending = !hasImage && !isRegenerating;

                return (
                    <div
                        key={panel.id}
                        ref={isSelected ? selectedItemRef : null}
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
                        className={cn(
                            "relative flex-shrink-0 group cursor-pointer transition-all duration-200",
                            isSelected && "scale-105 z-10",
                            onReorder && !isGenerating && "cursor-grab active:cursor-grabbing"
                        )}
                        onClick={(e) => {
                            if (isBatchMode && onToggleSelect) {
                                e.stopPropagation();
                                onToggleSelect(panel.id);
                            } else {
                                onSelect(index);
                            }
                        }}
                    >
                        {/* Panel thumbnail */}
                        <div
                            className={cn(
                                "relative w-24 aspect-[3/4] rounded-lg overflow-hidden transition-all",
                                "border-2",
                                isSelected
                                    ? "border-primary shadow-lg shadow-primary/20"
                                    : "border-transparent hover:border-muted-foreground/30",
                                isPending && "bg-muted/50",
                                // Status-based border colors
                                panel.status === "PENDING" && !isSelected && "border-gray-400/30",
                                panel.status === "GENERATING" && !isSelected && "border-blue-400/50 animate-pulse",
                                panel.status === "CHECKING" && !isSelected && "border-yellow-400/50",
                                panel.status === "APPROVED" && !isSelected && "border-green-400/50",
                                panel.status === "REJECTED" && !isSelected && "border-red-400/50",
                                panel.status === "FAILED" && !isSelected && "border-red-600/50"
                            )}
                        >
                            {hasImage ? (
                                <Image
                                    src={panel.cleanImageUrl || panel.imageUrl || ""}
                                    alt={`Panel ${index + 1}`}
                                    fill
                                    className="object-cover"
                                    sizes="96px"
                                    priority={index === 0}
                                />
                            ) : (
                                <div className="absolute inset-0 flex items-center justify-center">
                                    {isRegenerating || (isGenerating && isPending) ? (
                                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                    ) : (
                                        <AlertCircle className="h-4 w-4 text-muted-foreground/50" />
                                    )}
                                </div>
                            )}

                            {/* Batch selection checkbox */}
                            {isBatchMode && onToggleSelect && (
                                <div
                                    className="absolute top-1 left-1 h-4 w-4 rounded bg-background/90 border-2 flex items-center justify-center cursor-pointer z-20"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onToggleSelect(panel.id);
                                    }}
                                >
                                    {selectedPanelIds.has(panel.id) ? (
                                        <CheckSquare className="h-3 w-3 text-primary" />
                                    ) : (
                                        <Square className="h-3 w-3 text-muted-foreground" />
                                    )}
                                </div>
                            )}

                            {/* Panel number badge */}
                            <div className={cn(
                                "absolute bottom-1 left-1 h-4 w-4 rounded bg-black/70 text-white text-[9px] flex items-center justify-center font-mono font-bold",
                                isBatchMode && selectedPanelIds.has(panel.id) && "bg-primary"
                            )}>
                                {index + 1}
                            </div>

                            {/* Media indicators */}
                            <div className="absolute top-1 right-1 flex flex-col gap-0.5">
                                {hasAudio && (
                                    <div className="h-3.5 w-3.5 rounded-full bg-purple-500/90 flex items-center justify-center">
                                        <Music className="h-2 w-2 text-white" />
                                    </div>
                                )}
                                {hasVideo && (
                                    <div className="h-3.5 w-3.5 rounded-full bg-green-500/90 flex items-center justify-center">
                                        <Video className="h-2 w-2 text-white" />
                                    </div>
                                )}
                            </div>

                            {/* Status indicator */}
                            {panel.status === "APPROVED" && (
                                <div className="absolute top-1 left-1 h-3.5 w-3.5 rounded-full bg-green-500 flex items-center justify-center shadow-sm">
                                    <CheckCircle2 className="h-2.5 w-2.5 text-white" />
                                </div>
                            )}
                            {panel.status === "REJECTED" && (
                                <div className="absolute top-1 left-1 h-3.5 w-3.5 rounded-full bg-red-500 flex items-center justify-center shadow-sm">
                                    <XCircle className="h-2.5 w-2.5 text-white" />
                                </div>
                            )}
                            {panel.status === "FAILED" && (
                                <div className="absolute top-1 left-1 h-3.5 w-3.5 rounded-full bg-red-600 flex items-center justify-center shadow-sm">
                                    <XCircle className="h-2.5 w-2.5 text-white" />
                                </div>
                            )}
                            {panel.status === "GENERATING" && (
                                <div className="absolute top-1 left-1 h-3.5 w-3.5 rounded-full bg-blue-500 flex items-center justify-center shadow-sm animate-pulse">
                                    <Loader2 className="h-2.5 w-2.5 text-white animate-spin" />
                                </div>
                            )}
                            {panel.status === "CHECKING" && (
                                <div className="absolute top-1 left-1 h-3.5 w-3.5 rounded-full bg-yellow-500 flex items-center justify-center shadow-sm">
                                    <Loader2 className="h-2.5 w-2.5 text-white animate-spin" />
                                </div>
                            )}

                            {/* Completion indicator (only if all media ready and approved) */}
                            {hasImage && hasAudio && hasVideo && panel.status === "APPROVED" && (
                                <div className="absolute top-1 right-1 h-3.5 w-3.5 rounded-full bg-emerald-500 flex items-center justify-center shadow-sm">
                                    <Check className="h-2 w-2 text-white" />
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
