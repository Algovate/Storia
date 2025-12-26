"use client";

import { useRef, useEffect } from "react";
import Image from "next/image";
import { Music, Video, Check, AlertCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Panel } from "@/types/project";

interface UnifiedTimelineProps {
    panels: Panel[];
    selectedIndex: number;
    onSelect: (index: number) => void;
    isGenerating?: boolean;
    regeneratingPanelId?: string | null;
    className?: string;
}

export function UnifiedTimeline({
    panels,
    selectedIndex,
    onSelect,
    isGenerating = false,
    regeneratingPanelId = null,
    className,
}: UnifiedTimelineProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const selectedItemRef = useRef<HTMLDivElement>(null);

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
                        className={cn(
                            "relative flex-shrink-0 group cursor-pointer transition-all duration-200",
                            isSelected && "scale-105 z-10"
                        )}
                        onClick={() => onSelect(index)}
                    >
                        {/* Panel thumbnail */}
                        <div
                            className={cn(
                                "relative w-16 aspect-[3/4] rounded-lg overflow-hidden transition-all",
                                "border-2",
                                isSelected
                                    ? "border-primary shadow-lg shadow-primary/20"
                                    : "border-transparent hover:border-muted-foreground/30",
                                isPending && "bg-muted/50"
                            )}
                        >
                            {hasImage ? (
                                <Image
                                    src={panel.cleanImageUrl || panel.imageUrl || ""}
                                    alt={`Panel ${index + 1}`}
                                    fill
                                    className="object-cover"
                                    sizes="64px"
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

                            {/* Panel number badge */}
                            <div className="absolute bottom-1 left-1 h-4 w-4 rounded bg-black/70 text-white text-[9px] flex items-center justify-center font-mono font-bold">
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

                            {/* Completion indicator */}
                            {hasImage && hasAudio && hasVideo && (
                                <div className="absolute top-1 left-1 h-3.5 w-3.5 rounded-full bg-emerald-500 flex items-center justify-center">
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
