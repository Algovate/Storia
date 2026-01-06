import { Slider } from "@/components/ui";
import { Clock, Video as VideoIcon, Lock, Unlock } from "lucide-react";
import { cn } from "@/lib/utils";

interface DurationSliderProps {
    duration: number;
    actualDuration?: number;
    useEndFrame?: boolean;
    hasEndFrame?: boolean;
    disabled?: boolean;
    durationLocked?: boolean;
    modelMaxDuration?: number;
    onDurationChange?: (value: number) => void;
    onDurationLockedChange?: (locked: boolean) => void;
}

export function DurationSlider({
    duration,
    actualDuration,
    useEndFrame,
    hasEndFrame,
    disabled,
    durationLocked,
    modelMaxDuration,
    onDurationChange,
    onDurationLockedChange,
}: DurationSliderProps) {
    const showHint = duration >= 30 || useEndFrame;
    const isAiRecommended = useEndFrame;
    const sliderMax = 120;

    // Calculate threshold position percentage
    const thresholdPercentage = modelMaxDuration
        ? Math.min((modelMaxDuration / sliderMax) * 100, 100)
        : null;

    return (
        <div className={`space-y-2.5 ${disabled && !durationLocked ? "opacity-60" : ""}`}>
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <div className="p-1 bg-primary/10 rounded-md">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <span className="text-sm font-medium">目标时长</span>
                </div>
                <div className="flex items-center gap-2">
                    {/* Model Limit Warning */}
                    {modelMaxDuration && duration > modelMaxDuration && (
                        <span className="text-[10px] text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 animate-in fade-in">
                            超过模型上限 {modelMaxDuration}s (将分段生成)
                        </span>
                    )}

                    {actualDuration && actualDuration > 0 && (
                        <span className="text-xs text-muted-foreground mr-1">
                            实际: {actualDuration.toFixed(1)}s
                        </span>
                    )}

                    {onDurationLockedChange && (
                        <button
                            type="button"
                            onClick={() => onDurationLockedChange(!durationLocked)}
                            className={cn(
                                "flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors border",
                                durationLocked
                                    ? "bg-primary/10 text-primary border-primary/20 hover:bg-primary/20"
                                    : "bg-muted/50 text-muted-foreground border-transparent hover:bg-muted hover:text-foreground"
                            )}
                            title={durationLocked ? "已锁定时长" : "点击锁定时长"}
                        >
                            {durationLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                            <span>{durationLocked ? "锁定" : "自动"}</span>
                        </button>
                    )}

                    <span className="text-sm font-bold font-mono bg-muted px-2 py-0.5 rounded text-foreground">
                        {duration}s
                    </span>
                </div>
            </div>

            <div className="relative">
                <Slider
                    min={1}
                    max={sliderMax}
                    step={0.5}
                    value={[duration]}
                    onValueChange={(vals: number[]) => onDurationChange?.(vals[0])}
                    disabled={disabled}
                    className="py-1.5 relative z-10"
                />

                {/* Threshold Marker */}
                {thresholdPercentage !== null && (
                    <div
                        className="absolute top-0 bottom-0 w-0.5 bg-red-400/80 z-0 pointer-events-none"
                        style={{
                            left: `${thresholdPercentage}%`,
                            height: '100%'
                        }}
                        title={`模型上限: ${modelMaxDuration}s`}
                    >
                        <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[3px] border-l-transparent border-r-[3px] border-r-transparent border-t-[4px] border-t-red-400/80"></div>
                        <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[3px] border-l-transparent border-r-[3px] border-r-transparent border-b-[4px] border-b-red-400/80"></div>
                    </div>
                )}
            </div>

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
