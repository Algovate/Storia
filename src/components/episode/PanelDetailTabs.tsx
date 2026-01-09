"use client";

import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { ChevronRight, Video, Info, Volume2, Loader2, AlertTriangle, Clock, ChevronDown } from "lucide-react";
import type { Panel, Character } from "@/types/episode";
import type { PanelKeyframe } from "@/types/keyframes";
import { parseSoundDesignSpec } from "@/lib/audio/soundDesign";
import { formatTime } from "@/lib/config/timeline";
import { resolvePanelAudioUrl } from "@/lib/panels/audioUtils";
import { getMaxDuration } from "@/lib/video/modelCapabilities";

// Sub-components
// EditTab and VisualTab removed - content is in central script editor
import { InfoTab } from "./panel-detail/InfoTab";
import { VideoTab } from "./panel-detail/VideoTab";
import { SoundTab } from "./panel-detail/SoundTab";
import { DurationSlider } from "./panel-detail/DurationSlider";

import { UnifiedTimelineEditor } from "@/components/episode/audio/UnifiedTimelineEditor";
import { normalizePanelKeyframes, parsePanelKeyframes } from "@/lib/panels/keyframes";
import { serializeSoundDesignSpec } from "@/lib/audio/soundDesign";
import { useToast } from "@/components/ui";
import { useAIOrchestration } from "@/hooks/useAIOrchestration";

import { Button } from "@/components/ui";

interface PanelDetailTabsProps {
    panel: Panel;
    videoModel?: string | null;
    characters?: Character[]; // For sound design
    // Edit
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
    onSavePanel: (manual?: boolean) => Promise<void>;
    hasUnsavedChanges: boolean;
    isSaving: boolean;
    // Manual approval
    onApprove?: () => Promise<void>;
    isApproving?: boolean;
    // Audio/Video
    videoConfig?: {
        duration: number;
        cameraMotion: string;
        transitionType: string;
        bgmMood: string;
        durationLocked?: boolean;
        actualDuration?: number;
        targetDuration: number | null;
    };
    onVideoConfigChange?: (field: string, value: string | number | boolean) => void;
    // Smart video adjust
    onSmartVideoAdjust?: (scope?: "all" | "video" | "audio") => Promise<void>;
    onStartFrameChange?: (url: string | null) => void;
    onKeyframesChange?: (frames: PanelKeyframe[]) => void;
    onGenerateKeyframe?: (options: { timeRatio: number; timeSec?: number; keyframeId?: string }) => void;
    isAnalyzingVideo?: boolean;
    isGeneratingKeyframe?: boolean;
    onPreviewImageChange?: (url: string | null) => void;
    onCollapse?: () => void;
    currentTotalDuration?: number;
    recommendedTotalDuration?: number | null;
    targetDuration?: number | null;
    // Playback state
    isPlaying?: boolean;
    onPlayChange?: (playing: boolean) => void;
}

type TabType = "video" | "sound" | "info";



const PANEL_STATUS_LABELS: Record<string, string> = {
    PENDING: "待生成",
    GENERATING: "生成中",
    CHECKING: "校验中",
    APPROVED: "已通过",
    REJECTED: "已驳回",
    FAILED: "已失败",
};

const PANEL_STATUS_STYLES: Record<string, string> = {
    PENDING: "bg-blue-50 text-blue-700 border-blue-100",
    GENERATING: "bg-amber-50 text-amber-700 border-amber-100",
    CHECKING: "bg-sky-50 text-sky-700 border-sky-100",
    APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-100",
    REJECTED: "bg-rose-50 text-rose-700 border-rose-100",
    FAILED: "bg-rose-50 text-rose-700 border-rose-100",
};

export function PanelDetailTabs({
    panel,
    characters,
    videoModel,

    onPanelChange,
    onSavePanel,
    hasUnsavedChanges,
    isSaving,
    onApprove,
    isApproving = false,
    videoConfig,
    onVideoConfigChange,
    onSmartVideoAdjust,
    onStartFrameChange,
    onKeyframesChange,
    onGenerateKeyframe,
    isAnalyzingVideo = false,
    isGeneratingKeyframe = false,
    onPreviewImageChange,
    onCollapse,
    currentTotalDuration,
    recommendedTotalDuration,
    targetDuration,
    isPlaying,
    onPlayChange,
}: PanelDetailTabsProps) {
    const { success, error } = useToast();
    const { orchestrate, isLoading: isAIPlanLoading } = useAIOrchestration(panel.episodeId || "");
    const [activeTab, setActiveTab] = useState<TabType>("video");
    const [isTimelineExpanded, setIsTimelineExpanded] = useState(false);
    const [isTabsExpanded, setIsTabsExpanded] = useState(false);

    const hasImage = !!panel.imageUrl;
    const hasAudio = !!resolvePanelAudioUrl(panel);
    const hasVideo = !!panel.videoUrl;
    const statusLabel = PANEL_STATUS_LABELS[panel.status] ?? panel.status;
    const statusStyle = PANEL_STATUS_STYLES[panel.status] ?? "bg-muted text-muted-foreground border-muted";

    // Helper: Check if panel can be manually approved
    const canManuallyApprove = (panel.status === "REJECTED" || panel.status === "FAILED") && hasImage && !!onApprove;

    // Parse sound design spec for status indicator
    const soundDesignSpec = useMemo(() => {
        return parseSoundDesignSpec(
            typeof panel.soundDesignSpec === 'string' ? panel.soundDesignSpec : null
        ) || {};
    }, [panel.soundDesignSpec]);

    const tabs: { id: TabType; label: string; icon: React.ElementType }[] = [
        { id: "video", label: "视频", icon: Video },
        { id: "sound", label: "声音", icon: Volume2 },
        { id: "info", label: "信息", icon: Info },
    ];

    // Handlers for Unified Timeline
    const handleSoundDesignChange = (spec: any) => {
        const serialized = serializeSoundDesignSpec(spec);
        onPanelChange("soundDesignSpec", serialized || "");
    };

    const handleAIPlan = async () => {
        const result = await orchestrate({
            panelId: panel.id,
            narration: panel.narration ?? null,
            dialogue: panel.dialogue ?? null
        });

        if (result.success && result.tracks) {
            handleSoundDesignChange({
                ...soundDesignSpec,
                speechTracks: result.tracks,
            });
        }
    };

    // Parse keyframes for Unified Timeline
    const keyframes = useMemo(() => {
        return normalizePanelKeyframes(parsePanelKeyframes(panel.keyframes), videoConfig?.duration || 5);
    }, [panel.keyframes, videoConfig?.duration]);

    const formatDeltaLabel = (value: number | null | undefined) => {
        if (value === null || value === undefined) return "-";
        if (Math.abs(value) < 0.5) return "对齐";
        return `${value > 0 ? "+" : "-"}${formatTime(Math.abs(value))}`;
    };

    const getDeltaClass = (value: number | null | undefined) => {
        if (value === null || value === undefined) return "text-muted-foreground";
        if (Math.abs(value) < 2) return "text-emerald-600";
        return value > 0 ? "text-red-600" : "text-amber-600";
    };

    const getDeltaBadgeClass = (value: number | null | undefined) => {
        if (value === null || value === undefined) return "text-muted-foreground bg-muted/30 border-border/60";
        if (Math.abs(value) < 2) return "text-emerald-700 bg-emerald-50 border-emerald-200";
        return value > 0
            ? "text-red-700 bg-red-50 border-red-200"
            : "text-amber-700 bg-amber-50 border-amber-200";
    };

    const getDeltaBarClass = (value: number | null | undefined) => {
        if (value === null || value === undefined) return "bg-muted-foreground/40";
        if (Math.abs(value) < 2) return "bg-emerald-500";
        return value > 0 ? "bg-red-500" : "bg-amber-500";
    };

    const currentDelta = targetDuration !== null && targetDuration !== undefined && currentTotalDuration !== undefined
        ? currentTotalDuration - targetDuration
        : null;
    const recommendedDelta = targetDuration !== null && targetDuration !== undefined && recommendedTotalDuration !== null && recommendedTotalDuration !== undefined
        ? recommendedTotalDuration - targetDuration
        : null;


    return (
        <div className="flex flex-col h-full bg-background relative">
            {/* Header + Tabs */}
            <div className="shrink-0 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
                <div className="px-2 pt-2 pb-1">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[10px] text-muted-foreground">分镜</span>
                            <span className="text-[13px] font-semibold leading-none">#{panel.order + 1}</span>
                            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground ml-1.5">
                                <span className={cn("h-1.5 w-1.5 rounded-full", hasImage ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                                图像
                                <span className={cn("h-1.5 w-1.5 rounded-full", hasAudio ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                                配音
                                <span className={cn("h-1.5 w-1.5 rounded-full", (soundDesignSpec.bgm?.trackId || soundDesignSpec.soundEffects?.some(s => s.trackId)) ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                                音效
                                <span className={cn("h-1.5 w-1.5 rounded-full", hasVideo ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                                视频
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            {onCollapse && (
                                <button
                                    type="button"
                                    onClick={onCollapse}
                                    className="h-7 w-7 rounded-md border border-border/60 bg-background/70 text-muted-foreground hover:text-foreground hover:bg-background transition-colors flex items-center justify-center"
                                    aria-label="收起分镜详情"
                                    title="收起分镜详情"
                                >
                                    <ChevronRight className="h-4 w-4" />
                                </button>
                            )}
                            <span className={cn("text-[10px] font-medium px-2 py-0.5 rounded-full border", statusStyle)}>
                                {statusLabel}
                            </span>
                        </div>
                    </div>
                </div>
                {(recommendedTotalDuration !== null || recommendedDelta !== null) && (
                    <div className="px-2 pb-1">
                        <div className="flex flex-wrap items-center gap-1 text-[10px]">
                            {/* coverageLabel removed */}
                            {recommendedDelta !== null && (
                                <span className={cn("px-2 py-0.5 rounded-full border flex items-center gap-1", getDeltaBadgeClass(recommendedDelta))}>
                                    <span className={cn("h-3 w-0.5 rounded-full", getDeltaBarClass(recommendedDelta))} />
                                    <AlertTriangle className="h-3 w-3" />
                                    应用后偏差 {formatDeltaLabel(recommendedDelta)}
                                </span>
                            )}
                        </div>
                    </div>
                )}

                {/* Collapsible Timeline & Duration Section */}
                <div className="border-t">
                    <button
                        onClick={() => setIsTimelineExpanded(!isTimelineExpanded)}
                        className="w-full flex items-center justify-between px-3 py-2 hover:bg-muted/30 transition-colors"
                    >
                        <div className="flex items-center gap-2">
                            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="text-xs font-medium">时间线与时长</span>
                        </div>
                        <ChevronDown className={cn(
                            "h-4 w-4 text-muted-foreground transition-transform",
                            isTimelineExpanded && "rotate-180"
                        )} />
                    </button>
                    {isTimelineExpanded && (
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
                                    onUpdate={handleSoundDesignChange}
                                    onKeyframesChange={onKeyframesChange}
                                    onAIPlan={handleAIPlan}
                                    isAIPlanLoading={isAIPlanLoading}
                                    onPreviewImageChange={onPreviewImageChange}
                                />
                            </div>
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-0.5 px-2 pb-1 overflow-x-auto scrollbar-hide">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={cn(
                                "flex-1 flex items-center justify-center gap-1 rounded-md border px-1 py-0.5 text-[10px] font-medium transition-all whitespace-nowrap min-w-0 h-6",
                                activeTab === tab.id
                                    ? "bg-primary/10 text-primary border-primary/40"
                                    : "bg-muted/30 text-muted-foreground border-transparent hover:text-foreground hover:bg-muted/60"
                            )}
                            title={tab.label}
                        >
                            <tab.icon className="h-3 w-3 shrink-0" />
                            <span className="truncate">{tab.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-y-auto px-3 py-2.5 scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">

                {activeTab === "video" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <VideoTab
                            panel={panel}
                            videoConfig={videoConfig}
                            videoModel={videoModel}
                            onVideoConfigChange={onVideoConfigChange}
                            onSmartVideoAdjust={onSmartVideoAdjust}
                            onStartFrameChange={onStartFrameChange}
                            onKeyframesChange={onKeyframesChange}
                            onGenerateKeyframe={onGenerateKeyframe}
                            isAnalyzingVideo={isAnalyzingVideo}
                            isGeneratingKeyframe={isGeneratingKeyframe}
                            onPreviewImageChange={onPreviewImageChange}
                            characters={characters || []}
                        />
                    </div>
                )}

                {activeTab === "sound" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <SoundTab
                            panel={panel}
                            hasImage={hasImage}
                            videoDuration={videoConfig?.duration || 5}
                            onPanelChange={onPanelChange}
                        />
                    </div>
                )}

                {activeTab === "info" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <InfoTab
                            panel={panel}
                            canManuallyApprove={canManuallyApprove}
                            onApprove={onApprove}
                            isApproving={isApproving}
                            onPanelChange={onPanelChange}
                        />
                    </div>
                )}
            </div>

            {/* Global Save Button */}
            {/* Global Save Button - Persistent in Edit mode for Auto-save feedback */}
            {(hasUnsavedChanges || isSaving) && (
                <div className="shrink-0 border-t bg-background/95 px-3 py-2">
                    <Button
                        onClick={() => onSavePanel(true)}
                        disabled={isSaving || !hasUnsavedChanges}
                        size="sm"
                        variant={hasUnsavedChanges ? "default" : "secondary"}
                        className={cn(
                            "w-full h-8 shadow-sm transition-all",
                            hasUnsavedChanges
                                ? "bg-green-600 hover:bg-green-700 text-white"
                                : "bg-muted text-muted-foreground hover:bg-muted"
                        )}
                    >
                        {isSaving ? (
                            <>
                                <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                                保存中...
                            </>
                        ) : hasUnsavedChanges ? (
                            <>
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="mr-2"
                                >
                                    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                                    <polyline points="17 21 17 13 7 13 7 21" />
                                    <polyline points="7 3 7 8 15 8" />
                                </svg>
                                保存更改
                            </>
                        ) : (
                            <>
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="mr-2 opacity-50"
                                >
                                    <polyline points="20 6 9 17 4 12" />
                                </svg>
                                已自动保存
                            </>
                        )}
                    </Button>
                </div>
            )}
        </div>
    );
}
