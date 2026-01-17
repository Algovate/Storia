"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/infra/utils";
import { Play, Pause, Volume2, VolumeX } from "lucide-react";
import { EnhancedSoundEffect } from "@/lib/audio/sfxCategories";

interface SFXPreviewPlayerProps {
    /** Sound effect to preview */
    sfx: EnhancedSoundEffect;
    /** Whether the component is compact mode */
    compact?: boolean;
    /** Custom class name */
    className?: string;
    /** Callback when play state changes */
    onPlayStateChange?: (isPlaying: boolean) => void;
}

/**
 * Audio preview player for a single sound effect
 * Provides play/pause control and volume toggle
 */
export function SFXPreviewPlayer({
    sfx,
    compact = false,
    className,
    onPlayStateChange,
}: SFXPreviewPlayerProps) {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [progress, setProgress] = useState(0);
    const [duration, setDuration] = useState(sfx.duration || 0);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Construct audioUrl
    // If sfx has a direct url (e.g. generated sfx), use it.
    // Otherwise construct from category/filename.
    const audioUrl = (sfx as any).url || `/sfx/${sfx.category}/${sfx.filename}`;
    const fallbackUrl = (sfx as any).url ? "" : `/music/${sfx.filename}`;

    const onPlayStateChangeRef = useRef(onPlayStateChange);

    // Update ref when prop changes
    useEffect(() => {
        onPlayStateChangeRef.current = onPlayStateChange;
    }, [onPlayStateChange]);

    // Create audio element on mount
    useEffect(() => {
        const audio = new Audio();
        audio.preload = "metadata";
        audioRef.current = audio;

        const handleLoadedMetadata = () => {
            setDuration(audio.duration);
            setIsLoading(false);
            setError(null);
        };

        const handleTimeUpdate = () => {
            if (audio.duration) {
                setProgress((audio.currentTime / audio.duration) * 100);
            }
        };

        const handleEnded = () => {
            setIsPlaying(false);
            setProgress(0);
            onPlayStateChangeRef.current?.(false);
        };

        const handleError = () => {
            // Try fallback URL
            if (audio.src.includes('/sfx/')) {
                audio.src = fallbackUrl;
            } else {
                setError("无法加载音频");
                setIsLoading(false);
            }
        };

        audio.addEventListener('loadedmetadata', handleLoadedMetadata);
        audio.addEventListener('timeupdate', handleTimeUpdate);
        audio.addEventListener('ended', handleEnded);
        audio.addEventListener('error', handleError);

        return () => {
            audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
            audio.removeEventListener('timeupdate', handleTimeUpdate);
            audio.removeEventListener('ended', handleEnded);
            audio.removeEventListener('error', handleError);
            audio.pause();
            audio.src = '';
        };
    }, [audioUrl, fallbackUrl]); // Removed onPlayStateChange from deps

    const togglePlay = useCallback(() => {
        const audio = audioRef.current;
        if (!audio) return;

        if (!audio.src) {
            setIsLoading(true);
            audio.src = audioUrl;
        }

        if (isPlaying) {
            audio.pause();
            setIsPlaying(false);
            onPlayStateChangeRef.current?.(false);
        } else {
            audio.play().then(() => {
                setIsPlaying(true);
                onPlayStateChangeRef.current?.(true);
            }).catch(() => {
                setError("播放失败");
            });
        }
    }, [isPlaying, audioUrl]);

    const toggleMute = useCallback(() => {
        const audio = audioRef.current;
        if (!audio) return;

        audio.muted = !isMuted;
        setIsMuted(!isMuted);
    }, [isMuted]);

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    if (compact) {
        return (
            <Button
                variant="ghost"
                size="sm"
                className={cn("h-8 w-8 p-0", className)}
                onClick={togglePlay}
                disabled={isLoading || !!error}
            >
                {isLoading ? (
                    <div className="h-3 w-3 animate-spin rounded-full border border-current border-t-transparent" />
                ) : isPlaying ? (
                    <Pause className="h-4 w-4" />
                ) : (
                    <Play className="h-4 w-4" />
                )}
            </Button>
        );
    }

    return (
        <div className={cn("flex items-center gap-2 rounded-lg bg-muted/50 p-2", className)}>
            {/* Play/Pause button */}
            <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={togglePlay}
                disabled={isLoading || !!error}
            >
                {isLoading ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                ) : isPlaying ? (
                    <Pause className="h-4 w-4" />
                ) : (
                    <Play className="h-4 w-4" />
                )}
            </Button>

            {/* Progress bar */}
            <div className="flex-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                        className="h-full bg-primary transition-all duration-100"
                        style={{ width: `${progress}%` }}
                    />
                </div>
            </div>

            {/* Duration */}
            <span className="text-xs text-muted-foreground tabular-nums">
                {formatTime(duration)}
            </span>

            {/* Volume toggle */}
            <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={toggleMute}
            >
                {isMuted ? (
                    <VolumeX className="h-4 w-4 text-muted-foreground" />
                ) : (
                    <Volume2 className="h-4 w-4" />
                )}
            </Button>
        </div>
    );
}

export default SFXPreviewPlayer;
