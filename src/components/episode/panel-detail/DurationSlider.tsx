"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { Slider } from "@/components/ui";
import { Clock, Video as VideoIcon, Lock, Unlock } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { isNativeGenerationEngine, type GenerationEngine } from "@/lib/video/utils/videoConfigUtils";

interface DurationSliderProps {
    duration: number;
    actualDuration?: number;
    disabled?: boolean;
    durationLocked?: boolean;
    modelMaxDuration?: number;
    modelMinDuration?: number;
    onDurationChange?: (value: number) => void;
    onDurationLockedChange?: (locked: boolean) => void;
    generationEngine?: GenerationEngine;
    allowedDurations?: number[] | null;
    inline?: boolean; // When true, hide icon/label and make it more compact for single-row layout
}

export function DurationSlider({
    duration,
    actualDuration,
    disabled,
    durationLocked,
    modelMaxDuration,
    modelMinDuration,
    onDurationChange,
    onDurationLockedChange,
    generationEngine,
    allowedDurations,
    inline = false,
}: DurationSliderProps) {
    const isNativeEngine = isNativeGenerationEngine(generationEngine);
    const showHint = !isNativeEngine && duration >= 30;
    
    // Slider configuration constants - use model min if provided, otherwise default to 1
    const sliderMin = modelMinDuration && modelMinDuration > 0 ? modelMinDuration : 1;
    const sliderMax = 60;
    const sliderRange = sliderMax - sliderMin;
    
    // Unified helper function to calculate position percentage for any duration value
    // Formula: position = (value - sliderMin) / sliderRange * 100%
    // This ensures all markers (discrete durations, threshold) use the same calculation
    // Slider range: min=1, max=60, so:
    // - value=1 maps to position 0%
    // - value=60 maps to position 100%
    const calculatePosition = useCallback((value: number): number => {
        if (value < sliderMin || value > sliderMax) {
            console.warn(`[DurationSlider] Value ${value} out of range [${sliderMin}, ${sliderMax}]`);
            return value < sliderMin ? 0 : 100;
        }
        return ((value - sliderMin) / sliderRange) * 100;
    }, [sliderMin, sliderMax, sliderRange]);
    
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
    // Note: Slider allows values up to sliderMax (60s), but we snap/clamp to modelMaxDuration if needed
    const targetValue = allowedDurations && allowedDurations.length > 0
        ? snapToAllowed(rawValue)
        : (() => {
            let val = rawValue;
            if (modelMinDuration && modelMinDuration > 0) {
                val = Math.max(val, modelMinDuration);
            }
            if (modelMaxDuration) {
                val = Math.min(val, modelMaxDuration);
            }
            return val;
        })();

    const handleValueChange = (vals: number[]) => {
        let val = vals[0];
        
        // Clamp to min duration first
        if (modelMinDuration && modelMinDuration > 0) {
            val = Math.max(val, modelMinDuration);
        }
        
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

    // Calculate threshold position percentage using unified calculation
    const thresholdPercentage = useMemo(() => {
        if (!modelMaxDuration || modelMaxDuration <= 0) return null;
        const percentage = calculatePosition(modelMaxDuration);
        return Math.min(Math.max(percentage, 0), 100); // Clamp between 0 and 100
    }, [modelMaxDuration, calculatePosition]);

    return (
        <div className={cn(inline ? "space-y-0" : "space-y-2", disabled && !durationLocked && "opacity-60")}>
            <div className="flex items-center gap-3">
                {/* Left: Icon + Label (only show when not inline) */}
                {!inline && (
                    <div className="flex items-center gap-2 shrink-0">
                        <div className="p-1 bg-primary/10 rounded-md">
                            <Clock className="h-3.5 w-3.5 text-primary" />
                        </div>
                        <span className="text-sm font-medium">时长</span>
                    </div>
                )}

                {/* Middle: Slider */}
                <div className={cn("relative", inline ? "flex-1 min-w-[150px]" : "flex-1 relative min-w-[200px]")}>
                    <Slider
                        min={sliderMin}
                        max={sliderMax}
                        step={0.5}
                        value={[duration]}
                        onValueChange={handleValueChange}
                        disabled={disabled}
                        className="py-1.5 relative z-10"
                    />

                    {/* Enhanced Allowed Duration Markers */}
                    {allowedDurations && allowedDurations.map(d => {
                        // Use unified position calculation function
                        const pct = calculatePosition(d);
                        if (pct > 100 || pct < 0) return null;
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
            <div
                className={cn(
                    "flex items-center shrink-0",
                    inline ? "gap-1 whitespace-nowrap" : "flex-wrap gap-2"
                )}
            >
                {/* Real-time feedback: show adjustment hint for discrete durations (non-inline only) */}
                {!inline && allowedDurations && allowedDurations.length > 0 && rawValue !== targetValue && (
                    <span className="text-[10px] text-blue-600 font-medium animate-in fade-in whitespace-nowrap">
                        → 将调整为 {targetValue}s
                    </span>
                )}

                {/* Model Limit Warning - Enhanced (non-inline only, inline 由外层 PanelTimelineSection 处理提示） */}
                {!inline && modelMaxDuration !== undefined
                    && modelMaxDuration > 0
                    && duration > modelMaxDuration && (
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className={cn(
                            "text-xs px-2 py-1 rounded border font-medium animate-in fade-in whitespace-nowrap",
                            isNativeEngine
                                ? "text-red-600 bg-red-50 border-red-200"
                                : "text-amber-600 bg-amber-50 border-amber-200"
                        )}>
                            {isNativeEngine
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

                {/* Actual duration (non-inline only) */}
                {!inline && actualDuration && actualDuration > 0 && (
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                        实际: {actualDuration.toFixed(1)}s
                    </span>
                )}

                {/* Lock / Auto toggle */}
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

                {/* Current duration value */}
                <span className="text-sm font-bold font-mono bg-muted px-2 py-0.5 rounded text-foreground whitespace-nowrap">
                    {duration}s
                </span>
            </div>
            </div>

            {/* Supported durations labels (below slider for discrete models) - only show when not inline */}
            {!inline && allowedDurations && allowedDurations.length > 0 && (
                <div className="flex justify-between text-[10px] text-muted-foreground mt-1 px-2">
                    {allowedDurations.map(d => (
                        <span key={d} className="font-medium">{d}s</span>
                    ))}
                </div>
            )}
            
            {/* Model capability hints */}
            {!inline && (modelMinDuration || modelMaxDuration) && (
                <div className="text-[9px] text-muted-foreground/70 mt-1 px-2">
                    {modelMinDuration && modelMinDuration > 1 && (
                        <span>最小时长: {modelMinDuration}s</span>
                    )}
                    {modelMinDuration && modelMinDuration > 1 && modelMaxDuration && <span className="mx-1">•</span>}
                    {modelMaxDuration && (
                        <span>最大时长: {modelMaxDuration}s</span>
                    )}
                </div>
            )}

            {/* Long-shot hint - only show when not inline */}
            {!inline && showHint && (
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
