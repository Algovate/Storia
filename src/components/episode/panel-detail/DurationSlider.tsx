"use client";

import { useState, useEffect } from "react";
import { Slider } from "@/components/ui";
import { Clock, Video as VideoIcon, Lock, Unlock } from "lucide-react";
import { cn } from "@/lib/utils";

interface DurationSliderProps {
    duration: number;
    actualDuration?: number;
    disabled?: boolean;
    durationLocked?: boolean;
    modelMaxDuration?: number;
    onDurationChange?: (value: number) => void;
    onDurationLockedChange?: (locked: boolean) => void;
    singleClipMode?: boolean;
    allowedDurations?: number[] | null;
}

export function DurationSlider({
    duration,
    actualDuration,
    disabled,
    durationLocked,
    modelMaxDuration,
    onDurationChange,
    onDurationLockedChange,
    singleClipMode,
    allowedDurations,
}: DurationSliderProps) {
    const showHint = !singleClipMode && duration >= 30;
    const sliderMax = 60;
    
    // Track raw input value for real-time feedback
    const [rawValue, setRawValue] = useState(duration);
    
    // Sync rawValue with duration prop when it changes externally
    useEffect(() => {
        setRawValue(duration);
    }, [duration]);

    // Helper to find nearest allowed duration
    const snapToAllowed = (val: number) => {
        if (!allowedDurations || allowedDurations.length === 0) return val;
        return allowedDurations.reduce((prev, curr) =>
            Math.abs(curr - val) < Math.abs(prev - val) ? curr : prev
        );
    };

    // Calculate target value (what will actually be used)
    const targetValue = allowedDurations && allowedDurations.length > 0
        ? snapToAllowed(rawValue)
        : Math.min(rawValue, modelMaxDuration || sliderMax);

    const handleValueChange = (vals: number[]) => {
        let val = vals[0];
        
        // Always snap discrete durations to nearest allowed value
        // This ensures frontend display matches backend generation
        if (allowedDurations && allowedDurations.length > 0) {
            val = snapToAllowed(val);
        } else if (modelMaxDuration) {
            // For continuous durations, clamp to max
            val = Math.min(val, modelMaxDuration);
        }
        
        setRawValue(val);
        onDurationChange?.(val);
    };

    // Calculate threshold position percentage
    const thresholdPercentage = modelMaxDuration
        ? Math.min((modelMaxDuration / sliderMax) * 100, 100)
        : null;
    
    // Effective slider max (respect model limit)
    const effectiveSliderMax = modelMaxDuration 
        ? Math.min(modelMaxDuration, sliderMax) 
        : sliderMax;

    return (
        <div className={cn("space-y-2", disabled && !durationLocked && "opacity-60")}>
            <div className="flex items-center gap-3">
                {/* Left: Icon + Label */}
                <div className="flex items-center gap-2 shrink-0">
                    <div className="p-1 bg-primary/10 rounded-md">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <span className="text-sm font-medium">时长</span>
                </div>

                {/* Middle: Slider */}
                <div className="flex-1 relative min-w-[200px]">
                    <Slider
                        min={1}
                        max={effectiveSliderMax}
                        step={0.5}
                        value={[duration]}
                        onValueChange={handleValueChange}
                        disabled={disabled}
                        className="py-1.5 relative z-10"
                    />

                    {/* Enhanced Allowed Duration Markers */}
                    {allowedDurations && allowedDurations.map(d => {
                        const pct = (d / sliderMax) * 100;
                        if (pct > 100) return null;
                        const leftPercent = `${pct}%`;
                        return (
                            <div
                                key={d}
                                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 pointer-events-none z-0"
                                style={{ left: leftPercent }}
                                title={`支持时长: ${d}秒`}
                            >
                                {/* Vertical line marker */}
                                <div
                                    className="absolute w-0.5 bg-primary/50"
                                    style={{ 
                                        left: '50%',
                                        transform: 'translateX(-50%)',
                                        height: '12px',
                                        top: '50%',
                                        marginTop: '-6px'
                                    }}
                                />
                                {/* Value label above */}
                                <div className="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] text-muted-foreground whitespace-nowrap font-medium">
                                    {d}s
                                </div>
                            </div>
                        );
                    })}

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

                {/* Right: Controls */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {/* Real-time feedback: show adjustment hint for discrete durations */}
                    {allowedDurations && allowedDurations.length > 0 && rawValue !== targetValue && (
                        <span className="text-[10px] text-blue-600 font-medium animate-in fade-in whitespace-nowrap">
                            → 将调整为 {targetValue}s
                        </span>
                    )}

                    {/* Model Limit Warning - Enhanced */}
                    {modelMaxDuration && duration > modelMaxDuration && (
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className={cn(
                                "text-xs px-2 py-1 rounded border font-medium animate-in fade-in whitespace-nowrap",
                                singleClipMode
                                    ? "text-red-600 bg-red-50 border-red-200"
                                    : "text-amber-600 bg-amber-50 border-amber-200"
                            )}>
                                {singleClipMode
                                    ? `超过模型上限 ${modelMaxDuration}s (无法生成)`
                                    : `超过模型上限 ${modelMaxDuration}s (将分段生成)`}
                            </span>
                            <button
                                type="button"
                                onClick={() => onDurationChange?.(modelMaxDuration)}
                                className="text-xs px-2 py-1 rounded border border-primary/30 text-primary hover:bg-primary/10 transition-colors font-medium whitespace-nowrap"
                                title={`调整为模型最大值 ${modelMaxDuration}s`}
                            >
                                调整为 {modelMaxDuration}s
                            </button>
                        </div>
                    )}

                    {actualDuration && actualDuration > 0 && (
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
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

                    <span className="text-sm font-bold font-mono bg-muted px-2 py-0.5 rounded text-foreground whitespace-nowrap">
                        {duration}s
                    </span>
                </div>
            </div>

            {/* Supported durations labels (below slider for discrete models) */}
            {allowedDurations && allowedDurations.length > 0 && (
                <div className="flex justify-between text-[10px] text-muted-foreground mt-1 px-2">
                    {allowedDurations.map(d => (
                        <span key={d} className="font-medium">{d}s</span>
                    ))}
                </div>
            )}

            {/* Long-shot hint */}
            {showHint && (
                <div className="flex items-start gap-2 p-2 rounded-md border bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300">
                    <VideoIcon className="h-4 w-4 shrink-0 mt-0.5" />
                    <div className="text-xs">
                        <p className="font-medium">长分镜模式</p>
                        <p className="opacity-80">建议设置关键帧以增强视频连贯性。</p>
                    </div>
                </div>
            )}
        </div>
    );
}
