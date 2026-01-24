"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/infra/utils";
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

import { usePanelDetailLogic } from "@/hooks/usePanelDetailLogic";
import { useAudioSettings } from "@/hooks/useAudioSettings";

interface PanelDetailTabsProps {
    panel: Panel;
    episodeId: string;
    videoModel?: string | null;
    episodeVideoModel?: string; // Episode's default video model
    episodeImageModel?: string; // Episode's default image model
    characters?: Character[]; // For sound design
    seriesItems?: SeriesItem[];
    episodeItems?: EpisodeItem[];
    storySummary?: string | null; // Story summary for context
    // Edit
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
    onSavePanel: (manual?: boolean) => Promise<void>;
    hasUnsavedChanges: boolean;
    isSaving: boolean;
    onPanelUpdate?: (updates: Partial<Panel>) => Promise<void>;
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
    isAnalyzingVideo?: boolean;
    onKeyframesChange?: (frames: PanelKeyframe[]) => void;
    onOpenImageLightbox?: (url: string, title: string) => void;
    onCollapse?: () => void;
    // Shot Timeline props
    onGenerateShotTimelineGrid?: (options?: { saveToPanel?: boolean; regeneratePlan?: boolean }) => Promise<{ plan: any; formattedTimeline: string | null; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean; savedPlan?: boolean; savedGrid?: boolean }>;
    isGeneratingShotTimelineGrid?: boolean;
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
    episodeId,
    characters,
    videoModel,
    episodeVideoModel,
    episodeImageModel,
    seriesItems = [],
    episodeItems = [],
    storySummary,

    onPanelChange,
    onSavePanel,
    hasUnsavedChanges,
    isSaving,
    onPanelUpdate,
    onApprove,
    isApproving = false,
    videoConfig,
    onVideoConfigChange,
    onSmartVideoAdjust,
    onStartFrameChange,
    isAnalyzingVideo = false,
    onKeyframesChange,
    onOpenImageLightbox,
    onCollapse,
    currentTotalDuration,
    recommendedTotalDuration,
    targetDuration,
    isPlaying,
    onPlayChange,
    onGenerateShotTimelineGrid,
    isGeneratingShotTimelineGrid,
    shotTimelinePlan,
    shotTimelineGridImage,
    singleClipMode,
}: PanelDetailTabsProps) {
    const { audioEnabled, isLoading } = useAudioSettings();
    const [activeTab, setActiveTab] = useState<TabType>("video");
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

    const hasSfx = (() => {
        try {
            if (!soundDesignSpec) return false;
            return (soundDesignSpec.bgm?.trackId && soundDesignSpec.bgm.action === 'start') || soundDesignSpec.soundEffects?.some((s: any) => s.trackId);
        } catch {
            return false;
        }
    })();

    const tabs: { id: TabType; label: string; icon: React.ElementType; isReady?: boolean }[] = [
        { id: "video", label: "视频", icon: Video, isReady: hasVideo },
        { id: "image", label: "画面", icon: Image, isReady: hasImage },
        // Only show sound tab when audio is enabled (and not loading)
        ...(isLoading ? [] : (audioEnabled ? [{ id: "sound" as TabType, label: "声音", icon: Volume2, isReady: hasAudio || hasSfx }] : [])),
        { id: "info", label: "上下文", icon: Info },
    ];

    // If audio is disabled and we're on the sound tab, switch to video tab
    useEffect(() => {
        if (!isLoading && !audioEnabled && activeTab === "sound") {
            setActiveTab("video");
        }
        // Only depend on audio state, not tab state - the effect reads current tab value from state
    }, [audioEnabled, isLoading, activeTab]);

    return (
        <div className="flex flex-col h-full bg-background relative">
            {/* Header + Tabs */}
            <div className="shrink-0 border-b border-border/60 bg-slate-50/80 dark:bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-slate-50/70 dark:supports-[backdrop-filter]:bg-background/85">
                <PanelDetailHeader
                    panel={panel}
                    onCollapse={onCollapse}
                    currentTotalDuration={currentTotalDuration}
                    recommendedTotalDuration={recommendedTotalDuration}
                    targetDuration={targetDuration}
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

                <div className="flex items-center gap-1 px-2 pb-2 overflow-x-auto scrollbar-hide">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={cn(
                                "flex-1 flex items-center justify-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-medium transition-all whitespace-nowrap min-w-0 h-7 relative",
                                activeTab === tab.id
                                    ? "bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-700/50"
                                    : "bg-background/70 dark:bg-background/50 text-muted-foreground border-transparent hover:text-foreground hover:bg-background dark:hover:bg-background/70"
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
                            episodeImageModel={episodeImageModel}
                            onPanelChange={onPanelChange}
                            onPanelUpdate={onPanelUpdate}
                        />
                    </div>
                )}

                {activeTab === "video" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <VideoTab
                            panel={panel}
                            episodeId={episodeId}
                            videoConfig={videoConfig}
                            videoModel={videoModel}
                            episodeVideoModel={episodeVideoModel}
                            onVideoConfigChange={onVideoConfigChange}
                            onStartFrameChange={onStartFrameChange}
                            onOpenImageLightbox={onOpenImageLightbox}
                            onPanelUpdate={onPanelUpdate}
                            singleClipMode={singleClipMode}
                            onGenerateShotTimelineGrid={onGenerateShotTimelineGrid}
                            isGeneratingShotTimelineGrid={isGeneratingShotTimelineGrid}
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
                            soundDesignSpec={soundDesignSpec}
                            keyframes={keyframes}
                            targetDuration={videoConfig?.duration}
                            isPlaying={isPlaying}
                            onPlayChange={onPlayChange}
                            onKeyframesChange={onKeyframesChange}
                            onAIPlan={handleAIPlan}
                            isAIPlanLoading={isAIPlanLoading}
                            onOpenImageLightbox={onOpenImageLightbox}
                        />
                    </div>
                )}

                {activeTab === "info" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <InfoTab
                            panel={panel}
                            onPanelChange={onPanelChange}
                            seriesItems={seriesItems}
                            episodeItems={episodeItems}
                            characters={characters}
                            storySummary={storySummary}
                        />
                    </div>
                )}
            </div>

        </div>
    );
}
