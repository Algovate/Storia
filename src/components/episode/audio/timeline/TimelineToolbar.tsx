
import { Button } from "@/components/ui/Button";
import { Play, Pause, RefreshCw, Wand2, Image as ImageIcon, Music, Mic } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { SpeechTrack } from "@/types/episode";

interface TimelineToolbarProps {
    isPlaying: boolean;
    onPlayPause: () => void;
    currentTime: number;
    duration: number;
    tracks: SpeechTrack[];
    isGenerating: boolean;
    onGenerateSpeech: () => void;
    onAIPlan?: () => void;
    isAIPlanLoading?: boolean;
    readOnly?: boolean;
}

export function TimelineToolbar({
    isPlaying,
    onPlayPause,
    currentTime,
    duration,
    tracks,
    isGenerating,
    onGenerateSpeech,
    onAIPlan,
    isAIPlanLoading,
    readOnly
}: TimelineToolbarProps) {
    return (
        <div className="h-10 bg-slate-800 flex items-center px-2 space-x-2 border-b border-slate-700">
            <Button
                variant="ghost"
                size="sm"
                onClick={onPlayPause}
                className={cn("text-slate-300 hover:text-white", isPlaying && "text-amber-400")}
            >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </Button>
            <div className="text-xs font-mono text-slate-400">
                {currentTime.toFixed(1)}s / {duration.toFixed(1)}s
            </div>
            <div className="flex-1" />

            {/* Legend/Info */}
            <div className="flex items-center gap-3 text-[10px] text-slate-500 mr-4">
                <div className="flex items-center gap-1"><ImageIcon className="w-3 h-3" /> 关键帧</div>
                <div className="flex items-center gap-1"><Music className="w-3 h-3" /> 音效</div>
                <div className="flex items-center gap-1"><Mic className="w-3 h-3" /> 语音</div>
            </div>

            {tracks.length > 0 && (
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={onGenerateSpeech}
                    disabled={isGenerating || readOnly}
                    className={cn(
                        "text-slate-300 hover:text-white mr-1",
                        tracks.some(t => t.status === 'pending') && "text-amber-400 animate-pulse"
                    )}
                >
                    <RefreshCw className={cn("w-4 h-4 mr-1", isGenerating && "animate-spin")} />
                    {isGenerating ? "生成中..." : "生成语音"}
                </Button>
            )}

            <Button
                variant="ghost"
                size="sm"
                onClick={onAIPlan}
                disabled={!onAIPlan || readOnly || isAIPlanLoading}
                className={cn(
                    "text-slate-300 hover:text-white",
                    isAIPlanLoading && "cursor-wait opacity-80"
                )}
            >
                <Wand2 className={cn("w-4 h-4 mr-1", isAIPlanLoading && "animate-spin")} />
                {isAIPlanLoading ? "编排中..." : "AI 编排"}
            </Button>
        </div>
    );
}
