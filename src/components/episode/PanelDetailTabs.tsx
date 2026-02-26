"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/infra/utils";
import { Image, Loader2, Film, SkipForward, Volume2, VolumeX, History } from "lucide-react";
import type { Panel, Character, SeriesItem, EpisodeItem, EpisodeLocation } from "@/types/episode";
import type { PanelKeyframe } from "@/types/keyframes";

// Sub-components
import { StartTab } from "./panel-detail/StartTab";
import { NarrativeTab } from "./panel-detail/NarrativeTab";
import { EndTab } from "./panel-detail/EndTab";

import { PanelDetailHeader } from "./panel-detail/PanelDetailHeader";
import { ContextSection } from "./panel-detail/ContextSection";
import { PanelModelSelector } from "./panel-detail/PanelModelSelector";
import { PanelTargetDurationSelector } from "./panel-detail/PanelTargetDurationSelector";
import { Button } from "@/components/ui/Button";
import { ArtifactHistoryDialog } from "@/components/artifacts";

import { usePanelItems } from "@/hooks/usePanelItems";
import { useVideoModelCapabilities } from "@/hooks/useVideoModelCapabilities";
import { usePanelModelUpdate } from "@/hooks/usePanelModelUpdate";

interface PanelDetailTabsProps {
    panel: Panel;
    episodeId: string;
    videoModel?: string | null;
    episodeVideoModel?: string; // Episode's default video model
    episodeImageModel?: string; // Episode's default image model
    characters?: Character[]; // For sound design
    seriesItems?: SeriesItem[];
    episodeItems?: EpisodeItem[];
    locations?: EpisodeLocation[]; // Added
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
    onGenerateVideo?: (model: string) => Promise<void>; // Added
    isGeneratingVideo?: boolean; // Added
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
    locations = [], // Added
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
    onGenerateVideo, // Added
    isGeneratingVideo, // Added
    isPlaying,
    onPlayChange,
    onGenerateShotTimelineGrid,
    isGeneratingShotTimelineGrid,
    onGridDryRun,
    shotTimelinePlan,
    shotTimelineGridImage,
    singleClipMode,
    // panels, setPanels, etc removed from destructuring as they were commented out
    onInsertPanel,
    onInspectCharacter,
    onInspectItem,
}: PanelDetailTabsProps) {
    const [activeTab, setActiveTab] = useState<"start" | "narrative" | "end">("start");
    const [showSavedHint, setShowSavedHint] = useState(false);
    const [showVideoHistory, setShowVideoHistory] = useState(false);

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
    const hasVideo = !!panel.videoUrl;

    const { updateItems } = usePanelItems({
        episodeId,
        panelId: panel.id
    });

    // Extract video capabilities once here to pass down
    const effectiveVideoModel = panel.videoModel || videoModel || episodeVideoModel;
    const modelCapabilities = useVideoModelCapabilities(effectiveVideoModel);
    const supportsMultiShotNarrative = modelCapabilities?.supportsMultiShotNarrative ?? false;

    const { updateModel } = usePanelModelUpdate({
        modelType: "video",
        onPanelUpdate,
    });

    const handleTargetDurationChange = useCallback(
        (duration: number | null) => {
            if (duration !== null) {
                onVideoConfigChange?.("targetDuration", duration);
            }
        },
        [onVideoConfigChange]
    );

    // Updated Tabs: Start, Narrative, End
    const tabs: { id: "start" | "narrative" | "end"; label: string; icon: React.ElementType; isReady?: boolean; isHidden?: boolean }[] = [
        { id: "start", label: "起始", icon: Image, isReady: hasImage },
        { id: "narrative", label: "叙事", icon: Film, isHidden: !supportsMultiShotNarrative },
        { id: "end", label: "结束(后继)", icon: SkipForward, isReady: hasVideo },
    ];

    // Filter out hidden tabs
    const visibleTabs = tabs.filter(tab => !tab.isHidden);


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
                    onInspectCharacter={onInspectCharacter}
                    onInspectItem={onInspectItem}
                />

                {/* Persistent Video Model / Duration / Audio Row */}
                {episodeVideoModel && onPanelUpdate && (
                    <div className="flex items-center gap-2 px-3 py-1.5 border-b border-border/60 bg-muted/5 text-xs text-muted-foreground overflow-x-auto scrollbar-hide">
                        <PanelTargetDurationSelector
                            videoModel={effectiveVideoModel}
                            modelCapabilities={modelCapabilities ?? null}
                            targetDuration={videoConfig?.targetDuration ?? null}
                            onTargetDurationChange={handleTargetDurationChange}
                            singleClipMode={singleClipMode}
                        />
                        {modelCapabilities?.supportsAudio && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    const currentSpec = panel.soundDesignSpec || {};
                                    onPanelUpdate({
                                        soundDesignSpec: {
                                            ...currentSpec,
                                            enableModelAudio: !(panel.soundDesignSpec?.enableModelAudio)
                                        }
                                    });
                                }}
                                className={cn(
                                    "h-7 px-2 gap-1.5 transition-all",
                                    panel.soundDesignSpec?.enableModelAudio
                                        ? "bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 border border-emerald-500/20"
                                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                                )}
                                title="启用音效生成"
                            >
                                {panel.soundDesignSpec?.enableModelAudio
                                    ? <Volume2 className="h-3.5 w-3.5" />
                                    : <VolumeX className="h-3.5 w-3.5" />
                                }
                                <span className="text-[10px] font-medium">音效</span>
                            </Button>
                        )}
                        <div className="ml-auto shrink-0 flex items-stretch">
                            <PanelModelSelector
                                panel={panel}
                                modelType="video"
                                episodeDefaultModel={episodeVideoModel}
                                onModelChange={updateModel}
                                mode="split"
                                onPrimaryAction={async () => {
                                    if (onGenerateVideo && effectiveVideoModel) {
                                        await onGenerateVideo(effectiveVideoModel);
                                    }
                                }}
                                primaryLabel="生成视频"
                                primaryTitle="生成视频"
                                isPrimaryLoading={!!isGeneratingVideo}
                                primaryDisabled={!onGenerateVideo || !effectiveVideoModel}
                                mergeRight
                            />
                            <button
                                type="button"
                                onClick={() => setShowVideoHistory(true)}
                                className="inline-flex items-center gap-1 rounded-r border border-l-0 border-border/60 bg-background/50 px-2.5 py-1 text-[9px] hover:bg-muted/50 transition-colors"
                                title="历史记录"
                            >
                                <History className="h-3 w-3" />
                                <span>历史</span>
                            </button>
                        </div>
                    </div>
                )}
                <ArtifactHistoryDialog
                    open={showVideoHistory}
                    onOpenChange={setShowVideoHistory}
                    resourceType="panel"
                    resourceId={panel.id}
                    artifactType="AI_VIDEO"
                    title={`分镜 ${panel.order + 1} 视频历史记录`}
                    mediaCategory="video"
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
                        {visibleTabs.map((tab) => (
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

                {activeTab === "start" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-200">
                        <StartTab
                            panel={panel}
                            episodeId={episodeId}
                            episodeImageModel={episodeImageModel}
                            onPanelChange={onPanelChange}
                            onPanelUpdate={onPanelUpdate}

                            videoModel={effectiveVideoModel}
                            modelCapabilities={modelCapabilities}
                            onStartFrameChange={onStartFrameChange}
                            onOpenImageLightbox={onOpenImageLightbox}
                        />
                    </div>
                )}

                {activeTab === "narrative" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-200 h-full">
                        <NarrativeTab
                            panel={panel}
                            episodeId={episodeId}
                            episodeImageModel={episodeImageModel}
                            videoModel={effectiveVideoModel}
                            modelCapabilities={modelCapabilities}
                            onPanelUpdate={onPanelUpdate}

                            shotTimelineGridImage={shotTimelineGridImage}
                            onGenerateShotTimelineGrid={onGenerateShotTimelineGrid}
                            isGeneratingShotTimelineGrid={isGeneratingShotTimelineGrid}
                            onGridDryRun={onGridDryRun}
                            onOpenImageLightbox={onOpenImageLightbox}

                            shotTimelinePlan={shotTimelinePlan}
                            supportsMultiShotNarrative={supportsMultiShotNarrative}
                        />
                    </div>
                )}

                {activeTab === "end" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-200 h-full">
                        <EndTab
                            panel={panel}
                            episodeId={episodeId}
                            videoConfig={videoConfig}
                            videoModel={effectiveVideoModel}
                            episodeVideoModel={episodeVideoModel}
                            modelCapabilities={modelCapabilities}
                            onVideoConfigChange={onVideoConfigChange}
                            onPanelChange={onPanelChange}
                            onPanelUpdate={onPanelUpdate}
                            onGenerateVideo={onGenerateVideo}
                            isGeneratingVideo={isGeneratingVideo}
                            singleClipMode={singleClipMode}
                            onOpenImageLightbox={onOpenImageLightbox}
                            characters={characters}
                            items={episodeItems}
                            locations={locations}
                            shotTimelinePlan={shotTimelinePlan}

                            onGenerateShotTimelineGrid={onGenerateShotTimelineGrid}
                            isGeneratingShotTimelineGrid={isGeneratingShotTimelineGrid}
                            shotTimelineGridImage={shotTimelineGridImage}
                        />
                    </div>
                )}
            </div>
        </div>
    );
}
