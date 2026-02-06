"use client";

import React, { useRef } from 'react';
import { cn } from "@/lib/infra/utils";
import type { SpeechTrack } from "@/types/episode";
import { DraggableBlock } from "./DraggableBlock";
import { Trash2 } from 'lucide-react';
import { normalizeTime } from '@/lib/audio/timelineUtils';

interface DraggableTrackBlockProps {
    track: SpeechTrack;
    topOffset?: number;
    onUpdateStartTime: (id: string, time: number) => void;
    readOnly?: boolean;
}

export function DraggableTrackBlock({ track, topOffset = 4, onUpdateStartTime, readOnly }: DraggableTrackBlockProps) {
    const startTimeRef = useRef(normalizeTime(track.startTime));
    return (
        <DraggableBlock
            startTime={normalizeTime(track.startTime)}
            duration={normalizeTime(track.duration, 1.0)}
            topOffset={topOffset}
            onUpdate={(time) => onUpdateStartTime(track.id, time)}
            readOnly={readOnly}
            className={cn(
                "h-6 rounded px-2 text-xs overflow-hidden border",
                track.type === 'narration'
                    ? "bg-orange-600/40 border-orange-500/50 text-orange-50 hover:bg-orange-600/50"
                    : "bg-indigo-600/40 border-indigo-500/50 text-indigo-50 hover:bg-indigo-600/50",
            )}
            title={`${track.speakerName}: ${track.text}\n[${normalizeTime(track.startTime).toFixed(1)}s - ${(normalizeTime(track.startTime) + normalizeTime(track.duration)).toFixed(1)}s]`}
        >
            <div className="truncate font-medium mr-1">{track.speakerName}:</div>
            <div className="truncate opacity-70 flex-1">{track.text}</div>

            {/* Status Indicator */}
            {track.status === 'pending' && <div className="w-2 h-2 rounded-full bg-yellow-500 ml-1 flex-shrink-0" />}
            {track.status === 'generating' && <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse ml-1 flex-shrink-0" />}
            {track.status === 'success' && <div className="w-2 h-2 rounded-full bg-green-500 ml-1 flex-shrink-0" />}
            {track.status === 'failed' && <div className="w-2 h-2 rounded-full bg-red-500 ml-1 flex-shrink-0" />}
        </DraggableBlock>
    )
}
