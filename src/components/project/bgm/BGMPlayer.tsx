"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui";
import { Play, Pause, Volume2 } from "lucide-react";

interface BGMPlayerProps {
    audioUrl: string;
    title: string;
    subtitle?: string;
    volume?: number;
    onVolumeChange?: (volume: number) => void;
}

export function BGMPlayer({
    audioUrl,
    title,
    subtitle,
    volume = 0.5,
    onVolumeChange,
}: BGMPlayerProps) {
    const [isPlaying, setIsPlaying] = useState(false);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Initial volume setting
    useEffect(() => {
        if (audioRef.current && volume !== undefined) {
            audioRef.current.volume = volume;
        }
    }, [volume]);

    // Handle audio URL change
    useEffect(() => {
        setIsPlaying(false);
    }, [audioUrl]);

    const togglePlay = () => {
        if (!audioRef.current || !audioUrl) return;

        if (isPlaying) {
            audioRef.current.pause();
            setIsPlaying(false);
        } else {
            audioRef.current.play().catch(e => console.error("Playback failed:", e));
            setIsPlaying(true);
        }
    };

    const handleVolumeChange = (newVolume: number) => {
        if (onVolumeChange) {
            onVolumeChange(newVolume);
        }
        if (audioRef.current) {
            audioRef.current.volume = newVolume;
        }
    };

    // Stop playing when audio ends
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const handleEnded = () => setIsPlaying(false);
        audio.addEventListener('ended', handleEnded);
        return () => audio.removeEventListener('ended', handleEnded);
    }, [audioUrl]);

    return (
        <div className="p-4 bg-muted/50 rounded-lg space-y-3">
            <audio ref={audioRef} src={audioUrl} preload="metadata" />

            <div className="flex items-center gap-3">
                <Button
                    variant="outline"
                    size="icon"
                    onClick={togglePlay}
                    className="h-10 w-10 shrink-0"
                >
                    {isPlaying ? (
                        <Pause className="h-5 w-5" />
                    ) : (
                        <Play className="h-5 w-5" />
                    )}
                </Button>

                <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">
                        {title}
                    </div>
                    {subtitle && (
                        <div className="text-xs text-muted-foreground truncate">
                            {subtitle}
                        </div>
                    )}
                </div>
            </div>

            {/* Volume Control */}
            {onVolumeChange && (
                <div className="flex items-center gap-2">
                    <Volume2 className="h-4 w-4 text-muted-foreground" />
                    <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={volume}
                        onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                        className="flex-1 h-2 bg-muted rounded-full appearance-none cursor-pointer"
                    />
                    <span className="text-xs text-muted-foreground w-8 text-right">
                        {Math.round(volume * 100)}%
                    </span>
                </div>
            )}
        </div>
    );
}
