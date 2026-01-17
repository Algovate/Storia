"use client";

import { useMemo } from "react";
import { cn } from "@/lib/infra/utils";
import { Clock, AlertTriangle } from "lucide-react";
import type { Panel } from "@/types/episode";
import { DurationSlider } from "./DurationSlider";
import { getMaxDuration, getDiscreteDurations } from "@/lib/video/modelCapabilities";

interface PanelTimelineSectionProps {
    panel: Panel;
    videoConfig?: {
        duration: number;
        actualDuration?: number;
    };
    videoModel?: string | null;
    onVideoConfigChange?: (field: string, value: string | number | boolean) => void;
    singleClipMode?: boolean;
}

export function PanelTimelineSection({
    panel,
    videoConfig,
    videoModel,
    onVideoConfigChange,
    singleClipMode,
}: PanelTimelineSectionProps) {
    
    const modelMaxDuration = useMemo(() => {
        const max = getMaxDuration(videoModel);
        return max !== Infinity ? max : undefined;
    }, [videoModel]);
    
    // Check if target duration exceeds model limit in singleClipMode
    // Note: singleClipMode defaults to true if undefined, so we check it explicitly
    const targetDuration = videoConfig?.duration;
    const isSingleClipModeActive = singleClipMode !== false; // true if true or undefined
    const exceedsModelLimit = isSingleClipModeActive 
        && modelMaxDuration !== undefined 
        && modelMaxDuration > 0
        && targetDuration !== undefined
        && targetDuration !== null
        && targetDuration > modelMaxDuration;
    
    return (
        <div className="border-t bg-background">
            <div className="px-3 py-2">
                {/* Single row layout: Title + Single Clip Mode + Duration Slider */}
                <div className="flex items-center gap-3">
                    {/* Left: Title */}
                    <div className="flex items-center gap-2 shrink-0">
                        <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-xs font-medium whitespace-nowrap">时间线与时长</span>
                    </div>

                    {/* Middle: Duration Slider (inline) */}
                    <div className="flex-1 min-w-0">
                        <DurationSlider
                            duration={videoConfig?.duration || 5}
                            actualDuration={videoConfig?.actualDuration}
                            disabled={!!panel.durationLocked}
                            durationLocked={!!panel.durationLocked}
                            modelMaxDuration={modelMaxDuration}
                            onDurationChange={(value) => onVideoConfigChange?.("duration", value)}
                            onDurationLockedChange={(checked) => onVideoConfigChange?.("durationLocked", checked)}
                            singleClipMode={singleClipMode}
                            allowedDurations={getDiscreteDurations(videoModel)}
                            inline
                        />
                    </div>
                </div>

                {/* Warning: Target duration exceeds model limit in singleClipMode */}
                {exceedsModelLimit && (
                    <div className="mt-2 animate-in fade-in slide-in-from-top-2">
                        <div className={cn(
                            "flex items-start gap-2 p-2 rounded-md border text-xs",
                            "bg-red-50 border-red-300 text-red-800 dark:bg-red-950/40 dark:border-red-700 dark:text-red-200"
                        )}>
                            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                            <div className="flex-1">
                                <p className="font-semibold mb-1">
                                    设定的时长超过模型限制
                                </p>
                                <p className="leading-relaxed text-[11px]">
                                    设定的目标时长为 <span className="font-mono font-bold text-red-900 dark:text-red-100">{targetDuration.toFixed(1)}秒</span>，
                                    但模型最大支持 <span className="font-mono font-bold text-red-900 dark:text-red-100">{modelMaxDuration}秒</span>。
                                    {isSingleClipModeActive && (
                                        <span className="block mt-1 text-[10px] font-medium bg-red-100/50 dark:bg-red-900/30 px-2 py-1 rounded border border-red-200 dark:border-red-700">
                                            在单镜头模式下，超出部分将无法生成或被截断。请将时长调整为 {modelMaxDuration}秒 以内。
                                        </span>
                                    )}
                                </p>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
