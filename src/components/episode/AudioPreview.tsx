"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui";
import { Play, Pause, Volume2 } from "lucide-react";
import { cn } from "@/lib/infra/utils";

interface AudioPreviewProps {
    audioUrl: string;
    title?: string;
    className?: string;
    onPlay?: () => void;
    onPause?: () => void;
}

export function AudioPreview({
    audioUrl,
    title,
    className,
    onPlay,
    onPause,
}: AudioPreviewProps) {
    const [isPlaying, setIsPlaying] = useState(false);
    const [duration, setDuration] = useState<number | null>(null);
    const [currentTime, setCurrentTime] = useState(0);
    const audioRef = useRef<HTMLAudioElement>(null);

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const updateTime = () => setCurrentTime(audio.currentTime);
        const updateDuration = () => setDuration(audio.duration);
        const handleEnded = () => {
            setIsPlaying(false);
            setCurrentTime(0);
        };

        audio.addEventListener("timeupdate", updateTime);
        audio.addEventListener("loadedmetadata", updateDuration);
        audio.addEventListener("ended", handleEnded);

        return () => {
            audio.removeEventListener("timeupdate", updateTime);
            audio.removeEventListener("loadedmetadata", updateDuration);
            audio.removeEventListener("ended", handleEnded);
        };
    }, []);

    const togglePlay = () => {
        const audio = audioRef.current;
        if (!audio) return;

        if (isPlaying) {
            audio.pause();
            setIsPlaying(false);
            if (onPause) onPause();
        } else {
            audio.play();
            setIsPlaying(true);
            if (onPlay) onPlay();
        }
    };

    const formatTime = (seconds: number): string => {
        if (isNaN(seconds)) return "0:00";
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, "0")}`;
    };

    const progress = duration ? (currentTime / duration) * 100 : 0;

    return (
        <div className={cn("flex items-center gap-2 p-2 bg-muted/30 rounded-lg", className)}>
            <audio ref={audioRef} src={audioUrl} preload="metadata" />
            
            <Button
                onClick={togglePlay}
                size="sm"
                variant="ghost"
                className="h-8 w-8 p-0 shrink-0"
            >
                {isPlaying ? (
                    <Pause className="h-4 w-4" />
                ) : (
                    <Play className="h-4 w-4" />
                )}
            </Button>

            <div className="flex-1 min-w-0">
                {title && (
                    <div className="text-xs font-medium text-foreground truncate mb-0.5">
                        {title}
                    </div>
                )}
                <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                            className="h-full bg-primary transition-all"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                    <div className="text-[10px] text-muted-foreground shrink-0">
                        {formatTime(currentTime)} / {formatTime(duration || 0)}
                    </div>
                </div>
            </div>

            <Volume2 className="h-4 w-4 text-muted-foreground shrink-0" />
        </div>
    );
}

