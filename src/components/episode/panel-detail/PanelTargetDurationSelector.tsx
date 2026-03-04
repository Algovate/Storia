"use client";

import { useState, useEffect } from "react";
import { Clock, Check, ChevronDown, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";
import { isNativeGenerationEngine, type GenerationEngine } from "@/lib/video/utils/videoConfigUtils";

interface PanelTargetDurationSelectorProps {
    videoModel?: string | null;
    modelCapabilities: VideoModelCapabilities | null;
    targetDuration: number | null;
    onTargetDurationChange?: (duration: number | null) => void;
    generationEngine?: GenerationEngine;
}

export function PanelTargetDurationSelector({
    videoModel,
    modelCapabilities,
    targetDuration,
    onTargetDurationChange,
    generationEngine,
}: PanelTargetDurationSelectorProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [isUpdating, setIsUpdating] = useState(false);

    // Get duration options from model capabilities
    const minDuration = modelCapabilities?.minDuration ?? 4;
    const maxDuration = modelCapabilities?.maxDuration ?? 12;
    const defaultDuration = modelCapabilities?.maxDuration ?? 12; // Use max as default
    const supportedDurations = modelCapabilities?.supportedDurations;
    
    // Check if native engine is active (follows same logic as PanelTimelineSection)
    const isNativeEngine = isNativeGenerationEngine(generationEngine);

    // Generate duration options
    const durationOptions = supportedDurations && supportedDurations.length > 0
        ? supportedDurations.sort((a, b) => a - b)
        : (() => {
            // For continuous models, generate options from min to max
            const options: number[] = [];
            for (let i = minDuration; i <= maxDuration; i++) {
                options.push(i);
            }
            return options;
        })();

    // Auto-select default duration when model or capabilities change
    useEffect(() => {
        if (!videoModel || !onTargetDurationChange) return;

        // Only auto-select if current targetDuration is null or doesn't match model capabilities
        if (targetDuration === null) {
            onTargetDurationChange(defaultDuration);
        } else if (supportedDurations && supportedDurations.length > 0 && !supportedDurations.includes(targetDuration)) {
            // If target duration is not in supported list, reset to default
            onTargetDurationChange(defaultDuration);
        } else if (targetDuration < minDuration || targetDuration > maxDuration) {
            // If target duration is out of range, reset to default
            onTargetDurationChange(defaultDuration);
        }
    }, [
        videoModel,
        targetDuration,
        defaultDuration,
        minDuration,
        maxDuration,
        supportedDurations,
        onTargetDurationChange,
    ]);

    const handleDurationChange = async (duration: number) => {
        if (isUpdating) return;
        setIsUpdating(true);
        setIsOpen(false);
        try {
            onTargetDurationChange?.(duration);
        } finally {
            setIsUpdating(false);
        }
    };

    const displayDuration = targetDuration ?? defaultDuration;
    const durationLabel = `${displayDuration}s`;
    
    // Check if target duration exceeds model limit in native engine mode
    const exceedsModelLimit = isNativeEngine
        && maxDuration !== undefined 
        && maxDuration > 0
        && displayDuration !== undefined
        && displayDuration !== null
        && displayDuration > maxDuration;

    return (
        <div className="flex items-center gap-2">
            <div className="relative">
                <button
                    onClick={() => !isUpdating && setIsOpen(!isOpen)}
                    disabled={isUpdating}
                    className={cn(
                        "flex items-center gap-1.5 px-2 py-1 rounded text-xs border transition-colors",
                        "border-border bg-background hover:bg-accent",
                        isUpdating && "opacity-50 cursor-not-allowed",
                        exceedsModelLimit && "border-red-300 dark:border-red-700"
                    )}
                    type="button"
                >
                    <Clock className="w-3 h-3 text-muted-foreground" />
                    <span className="font-medium">目标时长</span>
                    <span className="font-mono text-[11px] opacity-70">{durationLabel}</span>
                    <ChevronDown className={cn(
                        "w-3 h-3 transition-transform",
                        isOpen && "rotate-180"
                    )} />
                </button>

                {isOpen && (
                    <>
                        {/* Backdrop */}
                        <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />

                        {/* Dropdown */}
                        <div className="absolute left-0 mt-1 w-48 bg-popover border border-border rounded-md shadow-lg z-50 max-h-64 overflow-y-auto">
                            <div className="px-2 py-1.5 text-[10px] text-muted-foreground border-b border-border">
                                选择目标时长
                            </div>

                            {/* Duration Options */}
                            {durationOptions.map((duration) => {
                                const isSelected = displayDuration === duration;

                                return (
                                    <button
                                        key={duration}
                                        onClick={() => handleDurationChange(duration)}
                                        className={cn(
                                            "w-full px-3 py-2 text-left text-sm hover:bg-accent transition-colors flex items-center justify-between gap-2",
                                            isSelected && "bg-accent"
                                        )}
                                        type="button"
                                    >
                                        <span className="font-mono">{duration}s</span>
                                        {isSelected && (
                                            <Check className="w-4 h-4 text-primary" />
                                        )}
                                    </button>
                                );
                            })}

                            {durationOptions.length === 0 && (
                                <div className="px-3 py-2 text-sm text-muted-foreground text-center">
                                    无可用时长选项
                                </div>
                            )}

                            {/* Model capability hint */}
                            {supportedDurations && supportedDurations.length > 0 ? (
                                <div className="px-2 py-1.5 text-[10px] text-muted-foreground border-t border-border">
                                    模型支持: {supportedDurations.join(', ')}s
                                </div>
                            ) : (
                                <div className="px-2 py-1.5 text-[10px] text-muted-foreground border-t border-border">
                                    模型支持: {minDuration}-{maxDuration}s (连续)
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
            
            {/* Warning Icon - Show when target duration exceeds model limit in native engine */}
            {exceedsModelLimit && (
                <div 
                    className="group relative"
                    title={`设定的目标时长为 ${displayDuration}秒，但模型最大支持 ${maxDuration}秒。在原生单段引擎下，超出部分将无法生成或被截断。`}
                >
                    <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400 animate-pulse" />
                </div>
            )}
        </div>
    );
}
