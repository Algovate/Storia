"use client";

import { cn } from "@/lib/infra/utils";
import type { PanelKeyframe } from "@/types/keyframes";
import { DraggableBlock } from "./DraggableBlock";
import Image from "next/image";

interface DraggableKeyframeMarkerProps {
    frame: PanelKeyframe;
    onUpdateStartTime: (id: string, time: number) => void;
    onOpenImageLightbox?: (url: string, title: string) => void;
    readOnly?: boolean;
}

export function DraggableKeyframeMarker({ frame, onUpdateStartTime, onOpenImageLightbox, readOnly }: DraggableKeyframeMarkerProps) {

    return (
        <DraggableBlock
            startTime={frame.timeSec || 0}
            duration={0.5} // Visual width representing a moment
            topOffset={12} // Centered in 56px height track
            onUpdate={(time) => onUpdateStartTime(frame.id, time)}
            readOnly={readOnly}
            className="flex flex-col items-center justify-center !overflow-visible w-auto" // Override width
            style={{ width: 'auto' }} // Override inline width style
        >
            <div 
                className="relative group cursor-pointer"
                onClick={(e) => {
                    e.stopPropagation();
                    if (frame.imageUrl) {
                        onOpenImageLightbox?.(frame.imageUrl, `关键帧 ${frame.label || ''} (${(frame.timeSec || 0).toFixed(1)}s)`);
                    }
                }}
            >
                {/* Current position marker */}
                <div className="absolute -top-1 left-1/2 -translate-x-1/2 text-[10px] font-mono text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 rounded px-1 -mt-4 whitespace-nowrap z-50 pointer-events-none">
                    {frame.label ? `${frame.label} - ` : ''}{(frame.timeSec || 0).toFixed(1)}s
                </div>
                <div className={cn(
                    "w-8 h-8 rounded-md border-2 overflow-hidden bg-slate-800 shadow-sm transition-transform hover:scale-110 relative",
                    frame.imageUrl ? "border-amber-500/50" : "border-slate-600 border-dashed"
                )}>
                    {frame.imageUrl ? (
                        <Image
                            src={frame.imageUrl}
                            alt=""
                            fill
                            className="object-cover"
                            unoptimized
                        />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-500 text-[10px]">
                            空
                        </div>
                    )}
                </div>
                {/* Point marker on line */}
                <div className="w-0.5 h-3 bg-amber-500/50 mx-auto mt-0.5 rounded-full" />
            </div >
        </DraggableBlock >
    );
}
