import { useRef, useEffect } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/infra/utils';
import { useVideoFrames, VideoFrame } from '@/hooks/useVideoFrames';
import { Loader2, AlertCircle } from 'lucide-react';

interface VideoFrameTimelineProps {
    videoUrl: string | null;
    className?: string;
    frameCount?: number;
    frameWidth?: number;
    height?: number;
    onFrameClick?: (time: number) => void;
    isLoading?: boolean; // Prop pass-through if parent manages loading
}

export function VideoFrameTimeline({
    videoUrl,
    className,
    frameCount = 10,
    frameWidth = 120, // slightly larger for visibility
    height = 80,
    onFrameClick,
    isLoading: externalLoading
}: VideoFrameTimelineProps) {
    const { frames, loading, error, duration } = useVideoFrames({
        videoUrl,
        frameCount,
        width: frameWidth,
    });

    const scrollContainerRef = useRef<HTMLDivElement>(null);

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        const ms = Math.floor((seconds % 1) * 10);
        return `${mins}:${secs.toString().padStart(2, '0')}.${ms}`;
    };

    if (!videoUrl) return null;

    if (loading || externalLoading) {
        return (
            <div className={cn("flex items-center justify-center p-4 bg-muted/30 rounded-md border border-dashed", className)} style={{ height }}>
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground mr-2" />
                <span className="text-sm text-muted-foreground">Generating timeline previews...</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className={cn("flex items-center justify-center p-4 bg-destructive/10 rounded-md border border-destructive/20", className)} style={{ height }}>
                <AlertCircle className="w-5 h-5 text-destructive mr-2" />
                <span className="text-sm text-destructive">Failed to load previews</span>
            </div>
        );
    }

    return (
        <div
            ref={scrollContainerRef}
            className={cn(
                "flex overflow-x-auto gap-1 p-1 bg-muted/20 rounded-md border scrollbar-thin scrollbar-thumb-muted-foreground/20",
                className
            )}
            style={{ height: height + 10 }} // Add padding for scrollbar
        >
            {frames.length === 0 ? (
                <div className="w-full flex items-center justify-center text-xs text-muted-foreground">
                    No frames available
                </div>
            ) : (
                frames.map((frame, index) => (
                    <div
                        key={`${frame.time}-${index}`}
                        className="relative flex-shrink-0 group cursor-pointer transition-opacity hover:opacity-90 active:scale-[0.98]"
                        style={{ width: frameWidth, height: '100%' }}
                        onClick={() => onFrameClick?.(frame.time)}
                    >
                        <div className="relative w-full h-full rounded overflow-hidden border border-border/50 bg-black/10">
                            {/* Use standard img for data URIs to avoid Next.js Image optimization overhead for dynamic blobs */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={frame.dataUrl}
                                alt={`Frame at ${formatTime(frame.time)}`}
                                className="w-full h-full object-cover"
                                loading="lazy"
                            />
                            <div className="absolute inset-0 flex items-end justify-center bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                <span className="text-[10px] text-white font-mono mb-1 px-1">
                                    {formatTime(frame.time)}
                                </span>
                            </div>
                        </div>
                    </div>
                ))
            )}
        </div>
    );
}
