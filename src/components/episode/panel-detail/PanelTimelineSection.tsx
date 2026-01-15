"use client";

import { cn } from "@/lib/utils";
import { Clock, ChevronDown, Square, CheckSquare } from "lucide-react";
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
                            modelMaxDuration={getMaxDuration(videoModel) !== Infinity ? getMaxDuration(videoModel) : undefined}
                            onDurationChange={(value) => onVideoConfigChange?.("duration", value)}
                            onDurationLockedChange={(checked) => onVideoConfigChange?.("durationLocked", checked)}
                            singleClipMode={singleClipMode}
                            allowedDurations={getDiscreteDurations(videoModel)}
                        />
                    </div>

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
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
