import { Play, Square, Volume2 } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { AudioGuard } from "@/components/common/AudioGuard";
import { MOOD_LABELS, MOOD_COLORS } from "../constants";
import type { SegmentMeta } from "../types";

interface TimelineSegmentProps {
    segment: SegmentMeta;
    isPlaying: boolean;
    startPx: number;
    widthPx: number;
    onSelect: (index: number) => void;
    onPlayPreview: (segment: SegmentMeta, e: React.MouseEvent) => void;
    draggable?: boolean;
    onDragStart?: (e: React.DragEvent) => void;
    onEdit?: (segmentId: string) => void;
}

export function TimelineSegment({
    segment,
    isPlaying,
    startPx,
    widthPx,
    onSelect,
    onPlayPreview,
    draggable,
    onDragStart,
    onEdit
}: TimelineSegmentProps) {
    return (
        <div
            className={cn(
                "absolute top-0 bottom-0 rounded-md px-2 py-0.5 text-[10px] font-medium whitespace-nowrap cursor-pointer transition-all group flex items-center gap-1.5",
                MOOD_COLORS[segment.mood] || "bg-muted/60 text-muted-foreground",
                isPlaying && "ring-2 ring-primary ring-offset-1 z-20 shadow-md"
            )}
            style={{ left: startPx, width: widthPx }}
            onClick={(e) => {
                e.stopPropagation();
                onSelect(segment.startIndex);
            }}
            onDoubleClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onEdit?.(segment.segmentId);
            }}
            draggable={draggable}
            onDragStart={onDragStart}
            aria-label={`跳转到分段起点 #${segment.startIndex + 1}`}
        >
            {/* Playback Control (Only visible when audio is enabled) */}
            <AudioGuard>
                <button
                    onClick={(e) => onPlayPreview(segment, e)}
                    className={cn(
                        "w-4 h-4 rounded-full bg-black/10 hover:bg-black/20 flex items-center justify-center transition-opacity",
                        isPlaying ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                    )}
                    title={isPlaying ? "停止试听" : "试听配乐"}
                >
                    {isPlaying ? (
                        <Square className="w-2 h-2 fill-current" />
                    ) : (
                        <Play className="w-2 h-2 fill-current ml-0.5" />
                    )}
                </button>
            </AudioGuard>

            <span className="truncate">
                {MOOD_LABELS[segment.mood]?.label ?? segment.mood}
            </span>

            {isPlaying && (
                <Volume2 className="w-3 h-3 animate-pulse opacity-50 ml-auto" />
            )}

            <div className="pointer-events-none absolute left-0 top-full mt-1 hidden w-max max-w-[200px] rounded-md border bg-background px-2 py-1 text-[10px] text-foreground shadow-lg group-hover:block z-30">
                <div className="font-medium">{MOOD_LABELS[segment.mood]?.tooltip ?? segment.mood}</div>
                <div className="text-muted-foreground">#${segment.startIndex + 1} - #{segment.endIndex + 1}</div>
                <div className="text-muted-foreground">
                    {segment.bpmRange?.[0]}-{segment.bpmRange?.[1]} BPM · 能量 {segment.energy}
                </div>
            </div>
        </div>
    );
}
