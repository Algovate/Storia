import { Play, Square, Mic, MessageSquare } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { AudioGuard } from "@/components/common/AudioGuard";
import type { SpeechSegmentMeta } from "../types";

interface SpeechSegmentProps {
    segment: SpeechSegmentMeta;
    isPlaying: boolean;
    startPx: number;
    widthPx: number;
    onSelect: (index: number) => void;
    onPlayPreview: (url: string) => void;
}

export function SpeechSegment({
    segment,
    isPlaying,
    startPx,
    widthPx,
    onSelect,
    onPlayPreview
}: SpeechSegmentProps) {
    // Style configuration
    const isNarration = segment.type === 'narration';
    const bgColor = isNarration
        ? "bg-orange-500/20 text-orange-700 hover:bg-orange-500/30 border-orange-200"
        : "bg-blue-500/20 text-blue-700 hover:bg-blue-500/30 border-blue-200";

    // Status Indicator
    const statusColor = {
        'pending': 'bg-yellow-400',
        'generating': 'bg-blue-400 animate-pulse',
        'success': 'bg-green-400',
        'failed': 'bg-red-400'
    }[segment.status] || 'bg-slate-400';

    return (
        <div
            className={cn(
                "absolute top-0 bottom-0 rounded px-2 py-0.5 text-[10px] whitespace-nowrap cursor-pointer transition-all group flex items-center gap-1.5 border",
                bgColor,
                isPlaying && "ring-2 ring-primary ring-offset-1 z-20 shadow-md"
            )}
            style={{ left: startPx + 2, width: Math.max(widthPx - 4, 20) }} // +2 margin
            onClick={() => onSelect(segment.startIndex)}
            title={`${segment.speakerName}: ${segment.text}`}
        >
            {/* Playback Control */}
            {segment.audioUrl && (
                <AudioGuard>
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            if (segment.audioUrl) onPlayPreview(segment.audioUrl);
                        }}
                        className={cn(
                            "w-4 h-4 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center transition-opacity shrink-0",
                            isPlaying ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                        )}
                    >
                        {isPlaying ? (
                            <Square className="w-2 h-2 fill-current" />
                        ) : (
                            <Play className="w-2 h-2 fill-current ml-0.5" />
                        )}
                    </button>
                </AudioGuard>
            )}

            {/* Icon */}
            <span className="opacity-50 shrink-0">
                {isNarration ? <Mic className="w-3 h-3" /> : <MessageSquare className="w-3 h-3" />}
            </span>

            {/* Text Content */}
            <div className="flex flex-col min-w-0 leading-tight">
                <span className="font-semibold truncate opacity-90">{segment.speakerName}</span>
                <span className="truncate opacity-75 text-[9px]">{segment.text}</span>
            </div>

            {/* Status Dot */}
            <div className={cn("w-1.5 h-1.5 rounded-full ml-auto shrink-0", statusColor)} />
        </div>
    );
}
