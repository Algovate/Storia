"use client";

import { useState, useRef, useEffect } from "react";
import { Play, Pause, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { Slider } from "@/components/ui/slider";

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

    const handleVolumeChange = (values: number[]) => {
        const newVolume = values[0];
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

    const isMuted = volume === 0;

    return (
        <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-muted/80 to-muted/40 p-4 backdrop-blur-sm border border-border/50">
            <audio ref={audioRef} src={audioUrl} preload="metadata" />

            {/* Decorative waveform background */}
            <div className="absolute inset-0 opacity-[0.03] pointer-events-none overflow-hidden">
                <div className="absolute bottom-0 left-0 right-0 h-16 flex items-end justify-around gap-0.5 px-4">
                    {[...Array(32)].map((_, i) => (
                        <div
                            key={i}
                            className={cn(
                                "w-1 bg-foreground rounded-t-full transition-all duration-300",
                                isPlaying && "animate-pulse"
                            )}
                            style={{
                                height: `${20 + Math.sin(i * 0.5) * 15 + Math.random() * 20}%`,
                                animationDelay: `${i * 50}ms`
                            }}
                        />
                    ))}
                </div>
            </div>

            <div className="relative flex items-center gap-4">
                {/* Play Button */}
                <button
                    onClick={togglePlay}
                    className={cn(
                        "relative flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center",
                        "bg-gradient-to-br from-primary to-primary/80 text-primary-foreground",
                        "shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30",
                        "hover:scale-105 active:scale-95",
                        "transition-all duration-200 ease-out",
                        "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    )}
                >
                    {/* Pulse ring when playing */}
                    {isPlaying && (
                        <span className="absolute inset-0 rounded-full bg-primary/20 animate-ping" />
                    )}
                    {isPlaying ? (
                        <Pause className="h-5 w-5 relative z-10" />
                    ) : (
                        <Play className="h-5 w-5 relative z-10 ml-0.5" />
                    )}
                </button>

                {/* Title and Subtitle */}
                <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">
                        {title}
                    </div>
                    {subtitle && (
                        <div className="text-xs text-muted-foreground truncate mt-0.5">
                            {subtitle}
                        </div>
                    )}
                </div>
            </div>

            {/* Volume Control */}
            {onVolumeChange && (
                <div className="relative flex items-center gap-3 mt-4 pt-3 border-t border-border/50">
                    <button
                        onClick={() => handleVolumeChange([isMuted ? 0.3 : 0])}
                        className="text-muted-foreground hover:text-foreground transition-colors"
                        title={isMuted ? "取消静音" : "静音"}
                    >
                        {isMuted ? (
                            <VolumeX className="h-4 w-4" />
                        ) : (
                            <Volume2 className="h-4 w-4" />
                        )}
                    </button>
                    <Slider
                        min={0}
                        max={1}
                        step={0.05}
                        value={[volume]}
                        onValueChange={handleVolumeChange}
                        className="flex-1"
                    />
                    <span className="text-xs text-muted-foreground font-medium tabular-nums w-9 text-right">
                        {Math.round(volume * 100)}%
                    </span>
                </div>
            )}
        </div>
    );
}
