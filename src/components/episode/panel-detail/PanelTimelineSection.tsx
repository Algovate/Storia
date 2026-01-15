"use client";

import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { Clock, ChevronDown, Square, CheckSquare, AlertTriangle } from "lucide-react";
import type { Panel, SoundDesignSpec } from "@/types/episode";
import type { PanelKeyframe } from "@/types/keyframes";
import { DurationSlider } from "./DurationSlider";
import { UnifiedTimelineEditor } from "@/components/episode/audio/UnifiedTimelineEditor";
import { getMaxDuration, getDiscreteDurations } from "@/lib/video/modelCapabilities";

interface PanelTimelineSectionProps {
    panel: Panel;
    soundDesignSpec: SoundDesignSpec;
    keyframes: PanelKeyframe[];
    videoConfig?: {
        duration: number;
        actualDuration?: number;
    };
    videoModel?: string | null;
    isExpanded: boolean;
    onToggle: () => void;
    onVideoConfigChange?: (field: string, value: string | number | boolean) => void;
    isPlaying?: boolean;
    onPlayChange?: (playing: boolean) => void;
    onUpdateSoundDesign: (spec: any) => void;
    onKeyframesChange?: (frames: PanelKeyframe[]) => void;
    onAIPlan: () => Promise<void>;
    isAIPlanLoading: boolean;
    onPreviewImageChange?: (url: string | null) => void;
    singleClipMode?: boolean;
}

export function PanelTimelineSection({
    panel,
    soundDesignSpec,
    keyframes,
    videoConfig,
    videoModel,
    isExpanded,
    onToggle,
    onVideoConfigChange,
    isPlaying,
    onPlayChange,
    onUpdateSoundDesign,
    onKeyframesChange,
    onAIPlan,
    isAIPlanLoading,
    onPreviewImageChange,
    singleClipMode,
}: PanelTimelineSectionProps) {
    // Track actual timeline duration (calculated from tracks, SFX, keyframes)
    const [actualTimelineDuration, setActualTimelineDuration] = useState(0);
    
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
        <div className="border-t">
            <button
                onClick={onToggle}
                className="w-full flex items-center justify-between px-3 py-2 hover:bg-muted/30 transition-colors"
            >
                <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-xs font-medium">时间线与时长</span>
                    {singleClipMode !== undefined && (
                        <span className={cn(
                            "flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border font-medium",
                            singleClipMode
                                ? "text-primary bg-primary/10 border-primary/20"
                                : "text-muted-foreground bg-muted/50 border-border"
                        )}>
                            {singleClipMode ? (
                                <>
                                    <CheckSquare className="h-2.5 w-2.5" />
                                    <span>单镜头</span>
                                </>
                            ) : (
                                <>
                                    <Square className="h-2.5 w-2.5" />
                                    <span>拼接</span>
                                </>
                            )}
                        </span>
                    )}
                </div>
                <ChevronDown className={cn(
                    "h-4 w-4 text-muted-foreground transition-transform",
                    isExpanded && "rotate-180"
                )} />
            </button>
            {isExpanded && (
                <div className="animate-in slide-in-from-top-2 duration-200">
                    {/* Duration Slider */}
                    <div className="px-3 pb-2 pt-1">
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
                        />
                    </div>

                    {/* Warning: Target duration exceeds model limit in singleClipMode */}
                    {exceedsModelLimit && (
                        <div className="px-3 pb-2 animate-in fade-in slide-in-from-top-2">
                            <div className={cn(
                                "flex items-start gap-2 p-3 rounded-md border-2 text-sm",
                                "bg-red-50 border-red-300 text-red-800 dark:bg-red-950/40 dark:border-red-700 dark:text-red-200",
                                "shadow-sm"
                            )}>
                                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                                <div className="flex-1 space-y-2">
                                    <p className="font-semibold text-base">
                                        设定的时长超过模型限制
                                    </p>
                                    <p className="leading-relaxed">
                                        设定的目标时长为 <span className="font-mono font-bold text-red-900 dark:text-red-100">{targetDuration.toFixed(1)}秒</span>，
                                        但模型最大支持 <span className="font-mono font-bold text-red-900 dark:text-red-100">{modelMaxDuration}秒</span>。
                                    </p>
                                    {isSingleClipModeActive && (
                                        <p className="text-xs font-medium bg-red-100/50 dark:bg-red-900/30 px-2 py-1.5 rounded border border-red-200 dark:border-red-700">
                                            在单镜头模式下，超出部分将无法生成或被截断。请将时长调整为 {modelMaxDuration}秒 以内。
                                        </p>
                                    )}
                                    {actualTimelineDuration > targetDuration && actualTimelineDuration > 0 && (
                                        <p className="text-xs opacity-75 mt-1 pt-2 border-t border-red-200 dark:border-red-700">
                                            提示：时间线实际内容延伸到了 {actualTimelineDuration.toFixed(1)}秒，可能会被截断到 {modelMaxDuration}秒。
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Unified Timeline */}
                    <div className="px-3 pb-3">
                        <UnifiedTimelineEditor
                            panel={panel as any}
                            spec={soundDesignSpec}
                            keyframes={keyframes}
                            targetDuration={videoConfig?.duration}
                            isPlaying={isPlaying}
                            onPlayChange={onPlayChange}
                            onUpdate={onUpdateSoundDesign}
                            onKeyframesChange={onKeyframesChange}
                            onAIPlan={onAIPlan}
                            isAIPlanLoading={isAIPlanLoading}
                            onPreviewImageChange={onPreviewImageChange}
                            onTimelineDurationChange={setActualTimelineDuration}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
