"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/infra/utils";
import { Video, Info, Volume2, Loader2, Image, Scissors, FileText } from "lucide-react";
import type { Panel, Character, SeriesItem, EpisodeItem } from "@/types/episode";
import type { PanelKeyframe } from "@/types/keyframes";


// Sub-components
// Sub-components
import { MotionTab } from "./panel-detail/MotionTab";
import { SoundTab } from "./panel-detail/SoundTab";
import { VisualTab } from "./panel-detail/VisualTab";
import { ScriptTab } from "./panel-detail/ScriptTab";
import { PanelDetailHeader } from "./panel-detail/PanelDetailHeader";
import { ContextSection } from "./panel-detail/ContextSection";

import { usePanelDetailLogic } from "@/hooks/usePanelDetailLogic";
import { useAudioSettings } from "@/hooks/useAudioSettings";
import { usePanelItems } from "@/hooks/usePanelItems";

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
    onGridDryRun?: () => Promise<void>;
    shotTimelinePlan?: any;
    shotTimelineGridImage?: string | null;
    currentTotalDuration?: number;
    recommendedTotalDuration?: number | null;
    targetDuration?: number | null;
    // Playback state
    isPlaying?: boolean;
    onPlayChange?: (playing: boolean) => void;
    singleClipMode?: boolean;
    // Split panel
    panels?: Panel[];
    setPanels?: React.Dispatch<React.SetStateAction<Panel[]>>;
    refreshEpisode?: () => Promise<void>;
    toast?: { success: (msg: string) => void; error: (msg: string) => void };
    setSelectedPanelId?: (panelId: string | null) => void;
    // Insert panel
    onInsertPanel?: (panelId: string) => void;
    // Navigation
    onInspectCharacter?: (characterId: string) => void;
    onInspectItem?: (itemId: string) => void;
}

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
    onGridDryRun,
    shotTimelinePlan,
    shotTimelineGridImage,
    singleClipMode,
    // panels,
    // setPanels,
    // refreshEpisode,
    // toast,
    // setSelectedPanelId,
    // setSelectedPanelId,
    onInsertPanel,
    onInspectCharacter,
    onInspectItem,
}: PanelDetailTabsProps) {
    // Hook for split dialog
    // We removed split functionality in favor of Insert
    // Keeping comment to preserve structure if needed later,
    // const splitDialog = usePanelSplitDialog({
    //     episodeId,
    //     panels: panels || [],
    //     setPanels: setPanels || (() => { }),
    //     refreshEpisode: refreshEpisode || (async () => { }),
    //     toast: toast || { success: () => { }, error: () => { } },
    //     setSelectedPanelId,
    // });
    const { audioEnabled, isLoading } = useAudioSettings();
    const [activeTab, setActiveTab] = useState<"visuals" | "motion" | "audio" | "script">("visuals");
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

    const { updateItems } = usePanelItems({
        episodeId,
        panelId: panel.id
    });

    const hasSfx = (() => {
        try {
            if (!soundDesignSpec) return false;
            return (soundDesignSpec.bgm?.trackId && soundDesignSpec.bgm.action === 'start') || soundDesignSpec.soundEffects?.some((s: any) => s.trackId);
        } catch {
            return false;
        }
    })();

    // Updated Tabs: Visuals, Motion, Script, Audio
    const tabs: { id: "visuals" | "motion" | "audio" | "script"; label: string; icon: React.ElementType; isReady?: boolean }[] = [
        { id: "visuals", label: "视觉", icon: Image, isReady: hasImage },
        { id: "motion", label: "动态", icon: Video, isReady: hasVideo },
        { id: "script", label: "台词", icon: FileText },
        // Only show sound tab when audio is enabled (and not loading)
        ...(isLoading ? [] : (audioEnabled ? [{ id: "audio" as const, label: "声音", icon: Volume2, isReady: hasAudio || hasSfx }] : [])),
    ];

    // If audio is disabled and we're on the sound tab, switch to script
    useEffect(() => {
        if (!isLoading && !audioEnabled && activeTab === "audio") {
            setActiveTab("script");
        }
    }, [audioEnabled, isLoading, activeTab]);

    return (
        <div className="flex flex-col h-full bg-background relative">
            {/* Header */}
            <div className="shrink-0 bg-background z-10">
                <PanelDetailHeader
                    panel={panel}
                    onCollapse={onCollapse}
                    currentTotalDuration={currentTotalDuration}
                    recommendedTotalDuration={recommendedTotalDuration}
                    targetDuration={targetDuration}
                    onInsert={onInsertPanel ? () => onInsertPanel(panel.id) : undefined}
                />

                {/* Global Context Section */}
                <ContextSection
                    panel={panel}
                    characters={characters}
                    episodeItems={episodeItems}
                    seriesItems={seriesItems}
                    onPanelChange={onPanelChange}
                    onItemsChange={updateItems}
                    storySummary={storySummary}
                    onInspectCharacter={onInspectCharacter}
                    onInspectItem={onInspectItem}
                />

                <div className="border-b border-border/60 bg-slate-50/80 dark:bg-muted/10">
                    {(isSaving || hasUnsavedChanges || showSavedHint) && (
                        <div className="flex items-center justify-end gap-2 px-2 pt-1 text-[10px] text-muted-foreground">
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

                    <div className="flex items-center gap-1 px-2 py-2 overflow-x-auto scrollbar-hide">
                        {tabs.map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={cn(
                                    "flex-1 flex items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap min-w-0 relative",
                                    activeTab === tab.id
                                        ? "bg-background shadow-sm text-foreground border-border"
                                        : "bg-transparent text-muted-foreground border-transparent hover:bg-muted/50 hover:text-foreground"
                                )}
                                title={tab.label}
                            >
                                <tab.icon className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{tab.label}</span>
                                {tab.isReady !== undefined && (
                                    <span
                                        className={cn(
                                            "absolute top-1 right-1 h-1.5 w-1.5 rounded-full",
                                            tab.isReady ? "bg-emerald-500" : "bg-transparent"
                                        )}
                                    />
                                )}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-y-auto bg-background/50 scrollbar-thin scrollbar-thumb-muted-foreground/20">

                {activeTab === "script" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-200">
                        <ScriptTab
                            panel={panel}
                            onPanelChange={onPanelChange}
                        />
                    </div>
                )}

                {activeTab === "visuals" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-200">
                        <VisualTab
                            panel={panel}
                            episodeImageModel={episodeImageModel}
                            onPanelChange={onPanelChange}
                            onPanelUpdate={onPanelUpdate}
                        />
                    </div>
                )}

                {activeTab === "motion" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-200">
                        <MotionTab
                            panel={panel}
                            episodeId={episodeId}
                            videoConfig={videoConfig}
                            videoModel={videoModel}
                            episodeVideoModel={episodeVideoModel}
                            onVideoConfigChange={onVideoConfigChange}
                            onPanelChange={onPanelChange}
                            onStartFrameChange={onStartFrameChange}
                            onOpenImageLightbox={onOpenImageLightbox}
                            onPanelUpdate={onPanelUpdate}
                            singleClipMode={singleClipMode}
                            onGenerateShotTimelineGrid={onGenerateShotTimelineGrid}
                            isGeneratingShotTimelineGrid={isGeneratingShotTimelineGrid}
                            onGridDryRun={onGridDryRun}
                            shotTimelinePlan={shotTimelinePlan}
                            shotTimelineGridImage={shotTimelineGridImage}
                        />
                    </div>
                )}

                {activeTab === "audio" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-200">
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
            </div>
        </div>
    );
}
