
import { useState } from "react";
import { Download, Play, Pause, AlertCircle, ChevronDown, ChevronRight } from "lucide-react";
import type { Panel } from "@/types/episode";
import { cn } from "@/lib/utils";

interface VideoResultSectionProps {
    panel: Panel;
}

export function VideoResultSection({ panel }: VideoResultSectionProps) {
    const [isExpanded, setIsExpanded] = useState(true);
    const [isPlaying, setIsPlaying] = useState(false);

    if (!panel.videoUrl) {
        return null;
    }

    const handleDownload = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (panel.videoUrl) {
            const link = document.createElement('a');
            link.href = panel.videoUrl;
            link.download = `panel_${panel.id}.mp4`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    };

    return (
        <div className="space-y-2">
            <div
                className="flex items-center justify-between rounded-md border border-border/60 bg-muted/30 px-2.5 py-1.5"
            >
                <div
                    className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground/90 cursor-pointer select-none flex-1"
                    onClick={() => setIsExpanded(!isExpanded)}
                >
                    <div className="h-3 w-0.5 rounded-full bg-indigo-500" />
                    {isExpanded ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
                    Generated Video
                </div>
                {panel.videoUrl && (
                    <button
                        onClick={handleDownload}
                        className="p-1 hover:bg-background rounded-md transition-colors text-muted-foreground hover:text-foreground"
                        title="Download Video"
                    >
                        <Download className="h-3.5 w-3.5" />
                    </button>
                )}
            </div>

            {isExpanded && (
                <div className="space-y-3 p-2.5 rounded-md border border-border/60 bg-muted/10 animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="rounded-md border border-border/60 bg-black overflow-hidden shadow-sm relative aspect-video">
                        <video
                            src={panel.videoUrl}
                            controls
                            className="w-full h-full object-contain"
                            onPlay={() => setIsPlaying(true)}
                            onPause={() => setIsPlaying(false)}
                        >
                            Your browser does not support the video tag.
                        </video>
                    </div>
                    {panel.videoDuration && (
                        <div className="flex items-center justify-end px-1">
                            <span className="text-[10px] text-muted-foreground">Duration: {panel.videoDuration}s</span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
