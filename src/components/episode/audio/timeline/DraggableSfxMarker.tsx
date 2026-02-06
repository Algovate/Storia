"use client";

import React from 'react';
import { cn } from "@/lib/infra/utils";
import { Music } from "lucide-react";
import type { SoundEffectTrigger } from "@/types/episode";
import { DraggableBlock } from "./DraggableBlock";
import { normalizeTime } from '@/lib/audio/timelineUtils';
import { SFX_INTENSITY_COLORS, getSfxIntensityLabel } from "./constants";

interface DraggableSfxMarkerProps {
    sfx: SoundEffectTrigger;
    index: number;
    onUpdateStartTime: (idx: number, time: number) => void;
    readOnly?: boolean;
}

export function DraggableSfxMarker({ sfx, index, onUpdateStartTime, readOnly }: DraggableSfxMarkerProps) {
    const intensityColor = SFX_INTENSITY_COLORS[sfx.intensity || ""] || "bg-slate-500";
    const tooltip = [
        `音效: ${sfx.type || "未命名"}`,
        `触发: ${normalizeTime(sfx.triggerTime).toFixed(1)}s`,
        `强度: ${getSfxIntensityLabel(sfx.intensity)}`,
        sfx.description ? `描述: ${sfx.description}` : ""
    ].filter(Boolean).join(" · ");

    return (
        <DraggableBlock
            startTime={normalizeTime(sfx.triggerTime)}
            duration={1.0} // 1s visual width
            topOffset={8}
            onUpdate={(time) => onUpdateStartTime(index, time)}
            readOnly={readOnly}
            className="h-6 rounded-full px-2 flex items-center bg-teal-600/40 border border-teal-500/50 text-teal-50 hover:bg-teal-600/50 text-[10px]"
            title={tooltip}
        >
            <span className={cn("w-2 h-2 rounded-full mr-1", intensityColor)} />
            <Music className="w-3 h-3 mr-1 opacity-70" />
            <span className="truncate max-w-[80px]">{sfx.type}</span>
        </DraggableBlock>
    )
}
