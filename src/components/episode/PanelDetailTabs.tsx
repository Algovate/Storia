"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Video, Info, Volume2, Loader2, Image } from "lucide-react";
import type { Panel, Character, SeriesItem, EpisodeItem } from "@/types/episode";
import type { PanelKeyframe } from "@/types/keyframes";

// Sub-components
// Sub-components
import { InfoTab } from "./panel-detail/InfoTab";
import { VideoTab } from "./panel-detail/VideoTab";
import { SoundTab } from "./panel-detail/SoundTab";
import { ImageTab } from "./panel-detail/ImageTab";
import { PanelDetailHeader } from "./panel-detail/PanelDetailHeader";
import { PanelTimelineSection } from "./panel-detail/PanelTimelineSection";

import { usePanelDetailLogic } from "@/hooks/usePanelDetailLogic";

interface PanelDetailTabsProps {
    panel: Panel;
    videoModel?: string | null;
    characters?: Character[]; // For sound design
    seriesItems?: SeriesItem[];
    episodeItems?: EpisodeItem[];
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
    // Shot Timeline props
    onGenerateShotTimeline?: (generateGrid?: boolean, saveToPanel?: boolean) => Promise<{ plan: any; formattedTimeline: string; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean }>;
    isGeneratingShotTimeline?: boolean;
    shotTimelinePlan?: any;
    shotTimelineGridImage?: string | null;
    currentTotalDuration?: number;
    recommendedTotalDuration?: number | null;
    targetDuration?: number | null;
    // Playback state
    isPlaying?: boolean;
    onPlayChange?: (playing: boolean) => void;
    singleClipMode?: boolean;
}

type TabType = "image" | "video" | "sound" | "info";

export function PanelDetailTabs({
    panel,
    characters,
    videoModel,
    seriesItems = [],
    episodeItems = [],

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
    singleClipMode,
    onGenerateShotTimeline,
    isGeneratingShotTimeline,
    shotTimelinePlan,
    shotTimelineGridImage,
}: PanelDetailTabsProps) {
    const [activeTab, setActiveTab] = useState<TabType>("image");
    const [isTimelineExpanded, setIsTimelineExpanded] = useState(false);
    const [showSavedHint, setShowSavedHint] = useState(false);
    const wasSavingRef = useRef(false);

    useEffect(() => {
        if (wasSavingRef.current && !isSaving && !hasUnsavedChanges) {
            setShowSavedHint(true);
            const timer = setTimeout(() => setShowSavedHint(false), 2000);
            return () => clearTimeout(timer);
        }
        wasSavingRef.current = isSaving;
    }, [isSaving, hasUnsavedChanges]);

    const hasImage = !!panel.imageUrl;
    const hasAudio = !!panel.audioUrl;
    const hasVideo = !!panel.videoUrl;
    const canManuallyApprove = (panel.status === "REJECTED" || panel.status === "FAILED") && hasImage && !!onApprove;

    // Use custom hook for logic
    const {
        soundDesignSpec,
        keyframes,
        isAIPlanLoading,
        handleSoundDesignChange,
        handleAIPlan
    } = usePanelDetailLogic({
        panel,
        videoConfig,
        onPanelChange
    });

    const tabs: { id: TabType; label: string; icon: React.ElementType; isReady?: boolean }[] = [
        { id: "image", label: "画面", icon: Image, isReady: hasImage },
        { id: "sound", label: "声音", icon: Volume2, isReady: hasAudio },
        { id: "video", label: "视频", icon: Video, isReady: hasVideo },
        { id: "info", label: "信息", icon: Info },
    ];

    return (
        <div className="flex flex-col h-full bg-background relative">
            {/* Header + Tabs */}
            <div className="shrink-0 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
                <PanelDetailHeader
                    panel={panel}
                    soundDesignSpec={soundDesignSpec}
                    onCollapse={onCollapse}
                    currentTotalDuration={currentTotalDuration}
                    recommendedTotalDuration={recommendedTotalDuration}
                    targetDuration={targetDuration}
                />

                {/* Collapsible Timeline & Duration Section */}
                <PanelTimelineSection
                    panel={panel}
                    soundDesignSpec={soundDesignSpec}
                    keyframes={keyframes}
                    videoConfig={videoConfig}
                    videoModel={videoModel}
                    isExpanded={isTimelineExpanded}
                    onToggle={() => setIsTimelineExpanded(!isTimelineExpanded)}
                    onVideoConfigChange={onVideoConfigChange}
                    isPlaying={isPlaying}
                    onPlayChange={onPlayChange}
                    onUpdateSoundDesign={handleSoundDesignChange}
                    onKeyframesChange={onKeyframesChange}
                    onAIPlan={handleAIPlan}
                    isAIPlanLoading={isAIPlanLoading}
                    onPreviewImageChange={onPreviewImageChange}
                    singleClipMode={singleClipMode}
                />

                {(isSaving || hasUnsavedChanges || showSavedHint) && (
                    <div className="flex items-center justify-end gap-2 px-2 pb-1 text-[10px] text-muted-foreground">
                        {isSaving ? (
                            <>
                                <Loader2 className="h-3 w-3 animate-spin" />
                                保存中...
                            </>
                        ) : showSavedHint ? (
                            <>
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                已保存
                            </>
                        ) : (
                            <>
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                待保存
                            </>
                        )}
                    </div>
                )}

                <div className="flex items-center gap-0.5 px-2 pb-1 overflow-x-auto scrollbar-hide">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={cn(
                                "flex-1 flex items-center justify-center gap-1.5 rounded-md border px-1 py-0.5 text-[10px] font-medium transition-all whitespace-nowrap min-w-0 h-6 relative",
                                activeTab === tab.id
                                    ? "bg-primary/10 text-primary border-primary/40"
                                    : "bg-muted/30 text-muted-foreground border-transparent hover:text-foreground hover:bg-muted/60"
                            )}
                            title={tab.label}
                        >
                            <div className="flex items-center gap-1">
                                <tab.icon className="h-3 w-3 shrink-0" />
                                <span className="truncate">{tab.label}</span>
                            </div>
                            {tab.isReady !== undefined && (
                                <span
                                    className={cn(
                                        "h-1.5 w-1.5 rounded-full",
                                        tab.isReady ? "bg-emerald-500" : "bg-muted-foreground/30"
                                    )}
                                />
                            )}
                        </button>
                    ))}
                </div>
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-y-auto px-3 py-2.5 scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">

                {activeTab === "image" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <ImageTab
                            panel={panel}
                            onPanelChange={onPanelChange}
                        />
                    </div>
                )}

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
                            onGenerateShotTimeline={onGenerateShotTimeline}
                            isGeneratingShotTimeline={isGeneratingShotTimeline}
                            shotTimelinePlan={shotTimelinePlan}
                            shotTimelineGridImage={shotTimelineGridImage}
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
                            seriesItems={seriesItems}
                            episodeItems={episodeItems}
                            characters={characters}
                        />
                    </div>
                )}
            </div>

        </div>
    );
}
