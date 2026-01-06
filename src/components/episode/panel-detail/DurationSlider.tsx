import { Slider } from "@/components/ui";
import { Clock, Video as VideoIcon } from "lucide-react";

interface DurationSliderProps {
    duration: number;
    useEndFrame?: boolean;
    hasEndFrame?: boolean;
    disabled?: boolean;
    onDurationChange?: (value: number) => void;
}

export function DurationSlider({
    duration,
    useEndFrame,
    hasEndFrame,
    disabled,
    onDurationChange,
}: DurationSliderProps) {
    const showHint = duration >= 30 || useEndFrame;
    const isAiRecommended = useEndFrame;

    return (
        <div className={`space-y-2.5 ${disabled ? "opacity-60" : ""}`}>
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <div className="p-1 bg-primary/10 rounded-md">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <span className="text-sm font-medium">视频时长</span>
                </div>
                <span className="text-sm font-bold font-mono bg-muted px-2 py-0.5 rounded text-foreground">
                    {duration}s
                </span>
            </div>
            <Slider
                min={1}
                max={120}
                step={0.5}
                value={[duration]}
                onValueChange={(vals: number[]) => onDurationChange?.(vals[0])}
                disabled={disabled}
                className="py-1.5"
            />
            <div className="flex justify-between text-[10px] text-muted-foreground px-1">
                <span>1s</span>
                <span>30s</span>
                <span>60s</span>
                <span>90s</span>
                <span>120s</span>
            </div>
            {/* Long-shot hint */}
            {showHint && (
                <div className={`flex items-start gap-2 p-2 rounded-md border ${isAiRecommended ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300' : 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'}`}>
                    <VideoIcon className="h-4 w-4 shrink-0 mt-0.5" />
                    <div className="text-xs">
                        <p className="font-medium">
                            {isAiRecommended ? '🎯 AI 建议使用结束帧' : '长分镜模式'}
                        </p>
                        <p className="opacity-80">
                            {isAiRecommended && !hasEndFrame ? '请生成结束帧以获得最佳视频效果。' : '建议设置结束帧以增强视频连贯性。'}
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
