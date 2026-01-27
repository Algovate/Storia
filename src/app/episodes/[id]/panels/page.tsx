"use client";

import { useState, useEffect, useRef, useCallback, useMemo, use } from "react";
import Link from "next/link";

import { Button, useToast } from "@/components/ui";
import { useEpisodeNameUpdate } from "@/hooks/useEpisodeNameUpdate";

import {
    UnifiedTimeline,
    PanelDetailTabs,
    EpisodeHeader,
    SmartVideoConfigDialog,
    TopToolbar,
    DirectorDialog,
} from "@/components/episode";
import { PlanDrawer } from "@/components/episode/PlanDrawer";
import { TaskQueueMiniBar } from "@/components/episode/TaskQueueMiniBar";
import { ChevronLeft, Loader2, LayoutGrid, Library, Clapperboard } from "lucide-react";
import { ResourceLibraryDialog } from "@/components/episode/resources/ResourceLibraryDialog";
import { ImageLightbox, type LightboxImage } from "@/components/common/ImageLightbox";

import type { Episode, Panel } from "@/types/episode";
import type { PanelUpdatePayload, BatchProgressPayload, TaskUpdatePayload } from "@/types/socket";
import { useSocket } from "@/hooks/useSocket";
import { calculateEpisodeTimeline, getTotalDuration } from "@/lib/config/timeline";
import {
    usePanelEditor,
    usePanelGeneration,
    useBatchOperations,
    usePanelExport,
    usePanelsData,
    usePanelsUIState,
    usePanelsRouting,
    usePanelsConfigActions,
    usePanelsPlaybackState,
    usePanelsBatchActions,
    usePanelsDialogs,
    usePanelsSelectionRouting,
    usePanelUpdate,
} from "@/hooks/panels";
import { useActionExpansion } from "@/hooks/panels/useActionExpansion";
import { useVideoConfig } from "@/hooks/panels/useVideoConfig";
import { PanelPreviewCard, PanelListView, PanelCardView } from "@/components/episode/panels";
import { PanelSplitDialog } from "@/components/episode/panels/PanelSplitDialog";
import { usePanelSplitDialog } from "@/hooks/panels/usePanelSplitDialog";
import { useLocations } from "@/hooks/useLocations";
import { useItems } from "@/hooks/useItems";
import { useCharacters } from "@/hooks/useCharacters";
import { getSingleClipModeFromEpisode } from "@/lib/video/utils/videoConfigUtils";
import { DEFAULT_VIDEO_MODEL } from "@/lib/config/constants";
import { useDirectorActionMode } from "@/hooks/useDirectorActionMode";
import { useDryRun } from "@/hooks/panels/useDryRun";
import { DryRunDialog } from "@/components/common/DryRunDialog";


interface PanelsPageProps {
    params: Promise<{ id: string }>;
}

export default function PanelsPage({ params }: PanelsPageProps) {
    const { id: episodeId } = use(params);

    // Core state
    const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null);

    const {
        isPlanDrawerOpen,
        setIsPlanDrawerOpen,
        isResourceLibraryOpen,
        setIsResourceLibraryOpen,
        handleResourceLibraryOpenChange,
        highlightCharacterId,
        highlightItemId,
        openResourceLibrary,
    } = usePanelsDialogs();

    // Refs
    const toast = useToast();
    const toastRef = useRef(toast);

    const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0, type: "", currentPanelOrder: 0 });
    const onBatchTaskUpdateRef = useRef<(payload: TaskUpdatePayload) => void>(() => { });

    const {
        isLoading,
        episode,
        setEpisode,
        panels,
        setPanels,
        originalPanels,
        setOriginalPanels,
        taskLastUpdate,
        setTaskLastUpdate,
        taskProgressMap,
        isGenerating,
        setIsGenerating,
        currentGeneratingPanelOrder,
        setCurrentGeneratingPanelOrder,
        refetchEpisode,
        setInitializeConfigs,
        panelsRef,
    } = usePanelsData({
        episodeId,
        onBatchTaskUpdateRef,
        setBatchProgress,
    });

    const { updateName: handleNameUpdate } = useEpisodeNameUpdate({
        episodeId,
        onSuccess: refetchEpisode,
    });

    const {
        isDirectorDialogOpen,
        setIsDirectorDialogOpen,
        handleInsertPanel
    } = useDirectorActionMode({
        episodeId,
        panels: episode?.panels,
        refreshEpisode: refetchEpisode
    });

    const {
        viewMode,
        setViewMode,
        selectedPanelId,
        setSelectedPanelId,
        selectedPanelIndex,
        setSelectedPanelIndex,
        selectedPanel,
        isDetailPanelOpen,
        setIsDetailPanelOpen,
    } = usePanelsUIState({
        panels,
    });

    // Split dialog hook (after all dependencies are declared)
    const splitDialog = usePanelSplitDialog({
        episodeId,
        panels,
        setPanels,
        refreshEpisode: refetchEpisode,
        toast,
        setSelectedPanelId,
    });

    const {
        isDryRunOpen,
        setIsDryRunOpen,
        dryRunData,
        isDryRunLoading,
        handleDryRun,
        handleRealRun,
    } = useDryRun({ episodeId });

    usePanelsSelectionRouting({
        panels,
        selectedPanelId,
        onSelectPanelId: setSelectedPanelId,
    });

    const handleSelectPanelIndex = useCallback((index: number) => {
        setSelectedPanelIndex(index);
    }, [setSelectedPanelIndex]);

    const refreshEpisodeData = useCallback(() => {
        refetchEpisode();
    }, [refetchEpisode]);

    // Use custom hook for panel updates
    const { updatePanelViaAPI, refreshPanel } = usePanelUpdate({
        episodeId,
        selectedPanel,
        setPanels,
        setOriginalPanels,
    });

    const skipConsistencyCheck = episode?.skipConsistencyCheck ?? true;

    const {
        videoConfigs,
        generatingVideoPanel,
        isAnalyzingVideo,
        showVideoConfigDialog,
        setShowVideoConfigDialog,
        videoConfigsResult,
        isApplyingVideoConfigs,
        audioSegmentStrategy,
        setAudioSegmentStrategy,
        perceptionCompressionEnabled,
        setPerceptionCompressionEnabled,
        initializeConfigs,
        handleGenerateVideo,
        handleStartFrameChange,
        handleKeyframesChange,
        handleVideoConfigChange,
        handleSmartVideoAdjust,
        handleApplyVideoConfigs,
        handleAnalysisComplete,
        handleGenerateShotTimelineGrid,
        isGeneratingShotTimelineGrid,
        shotTimelinePlan,
        shotTimelineGridImage,
    } = useVideoConfig({
        episodeId: episodeId,
        episode: episode,
        panels,
        setPanels,
        setOriginalPanels,
        setEpisode,
        selectedPanel,
        toast,
        setTaskLastUpdate,
    });

    useEffect(() => {
        setInitializeConfigs(initializeConfigs);
    }, [initializeConfigs, setInitializeConfigs]);

    const locations = useLocations({
        episodeId: episodeId,
    });

    const items = useItems({
        episodeId: episodeId,
        initialItems: episode?.items || [],
    });

    const characters = useCharacters({
        episodeId: episodeId,
        initialCharacters: episode?.characters || [],
        onUpdate: refreshEpisodeData,
        setTaskLastUpdate,
    });

    const {
        savingPanel,
        deletingPanel,
        hasUnsavedChanges,
        handlePanelChange,
        handleSavePanel,
        handleDeletePanel,
        handleReorderPanels,
    } = usePanelEditor({
        episodeId,
        panels,
        setPanels,
        originalPanels,
        setOriginalPanels,
        selectedPanel,
        selectedPanelId,
        setSelectedPanelId,
        setEpisode,
        toast,
    });

    const {
        regeneratingPanel,
        approvingPanel,
        generatingAudioPanel,
        handleRegeneratePanel,
        handleApprovePanel,
        handleGenerateAudio,
        handleRetryRejectedPanels,
    } = usePanelGeneration({
        episodeId,
        panels,
        setPanels,
        setOriginalPanels,
        setEpisode,
        selectedPanel,
        toast,
        setTaskLastUpdate,
    });

    const {
        selectedPanelIds,
        setSelectedPanelIds,
        isBatchMode,
        setIsBatchMode,
        isBatchOperating,
        handleBatchGenerate,
        generateBgmAndSfx,
        handleTaskUpdate: onBatchTaskUpdate, // For WebSocket-based task completion
        generateSpeech,
        getSpeakablePanels,
    } = useBatchOperations({
        episodeId: episodeId,
        episode: episode,
        skipConsistencyCheck,
        panels,
        setPanels,
        setEpisode,
        videoConfigs,
        setIsGenerating,
        setCurrentGeneratingPanelOrder,
        toast,
        setTaskLastUpdate,
    });

    useEffect(() => {
        onBatchTaskUpdateRef.current = onBatchTaskUpdate;
    }, [onBatchTaskUpdate]);

    // Derived state (must come after hooks that provide variables)
    const selectedPanelHasUnsavedChanges = selectedPanel ? hasUnsavedChanges(selectedPanel.id) : false;
    const isSavingSelectedPanel = selectedPanel ? savingPanel === selectedPanel.id : false;

    const {
        isExporting,
        handleExport,
    } = usePanelExport({
        episodeId,
        panels,
        toast,
        setTaskLastUpdate,
    });
    const { expandAction, isExpanding: isEnhancingAction } = useActionExpansion({
        episodeId,
        panelId: selectedPanel?.id ?? "",
        onSuccess: (newAction) => {
            if (selectedPanel?.id) {
                handlePanelChange("action", newAction, selectedPanel.id);
            }
        },
    });
    const handleEnhanceAction = useCallback(() => {
        if (!selectedPanel?.id) return;
        expandAction();
    }, [selectedPanel?.id, expandAction]);

    const {
        handleBatchEnhanceDetails,
        applySmartConfig,
    } = usePanelsBatchActions({
        episodeId,
        panels,
        isBatchMode,
        isBatchOperating,
        selectedPanelIds,
        setTaskLastUpdate,
        toast,
        applyVideoConfigs: handleApplyVideoConfigs,
        generateBgmAndSfx,
        generateSpeech,
        getSpeakablePanels,
    });

    // Derived state for UI
    const selectedVideoConfig = selectedPanel ? videoConfigs.get(selectedPanel.id) : undefined;
    const currentTotalDuration = getTotalDuration(
        calculateEpisodeTimeline(
            panels.map((panel) => ({
                order: panel.order,
                rhythmTag: panel.rhythmTag,
                videoDuration: panel.videoDuration ?? null,
            }))
        )
    );
    const recommendedTotalDuration = videoConfigsResult.length > 0
        ? videoConfigsResult.reduce((sum, config) => sum + config.duration, 0)
        : null;
    const targetDuration = episode?.targetDuration ?? null;

    const handlePreviewReset = useCallback(() => {
        setLightboxImage(null);
    }, []);

    const { isVideoPlaying, setIsVideoPlaying } = usePanelsPlaybackState({
        selectedPanelId: selectedPanel?.id,
        selectedPanelIndex,
        onPreviewReset: handlePreviewReset,
    });

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);


    const { syncViewMode } = usePanelsRouting({
        panels,
        viewMode,
        onSetViewMode: setViewMode,
        onSelectPanelId: setSelectedPanelId,
        onSceneHighlight: ({ sceneId, total }) => {
            const scenePanels = panels.filter((panel) => panel.sceneId === sceneId);
            const firstPanelId = scenePanels[0]?.id;
            if (!firstPanelId) return;

            setTimeout(() => {
                const panelElement = document.querySelector(`[data-panel-id="${firstPanelId}"]`);
                if (panelElement) {
                    panelElement.scrollIntoView({ behavior: "smooth", block: "center" });
                    panelElement.classList.add("animate-pulse");
                    setTimeout(() => panelElement.classList.remove("animate-pulse"), 2000);
                }
            }, 100);

            toastRef.current.success(`已定位到场景的分镜（共 ${total} 个）`);
        },
    });


    const {
        handleTargetDurationChange,
    } = usePanelsConfigActions({
        episodeId,
        onEpisodeUpdate: setEpisode,
        toast: {
            success: toastRef.current.success,
            error: toastRef.current.error,
        },
    });

    // WebSocket handlers for real-time panel updates




    // Loading state
    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-6 w-6 animate-spin text-emerald-300" />
                    <span className="text-xs uppercase tracking-[0.35em] text-slate-400">Loading Panels</span>
                </div>
            </div>
        );
    }






    return (
        <div className="h-screen w-full bg-background flex flex-col overflow-hidden">
            <div className="relative bg-slate-950 text-slate-100">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.18),_transparent_55%),radial-gradient(circle_at_bottom,_rgba(148,163,184,0.18),_transparent_60%)]" />
                <div className="absolute left-0 top-0 h-full w-full opacity-60">
                    <div className="absolute left-[-120px] top-[-120px] h-72 w-72 rounded-full bg-emerald-500/20 blur-3xl" />
                    <div className="absolute right-[-160px] bottom-[-140px] h-80 w-80 rounded-full bg-slate-500/30 blur-3xl" />
                </div>
                <div className="relative">
                    <EpisodeHeader
                        episodeId={episodeId}
                        episodeName={episode?.name}
                        seriesId={episode?.series?.id}
                        seriesName={episode?.series?.name}
                        onNameUpdate={handleNameUpdate}
                        center={
                            <TaskQueueMiniBar
                                episodeId={episodeId}
                                lastUpdate={taskLastUpdate}
                                id="task-queue-mini"
                                onTaskComplete={(task) => {
                                    // Handle AI Analysis completion
                                    if (task.type === 'AI_ANALYSIS') {
                                        handleAnalysisComplete(task);
                                    }

                                    // Refetch panels when a task completes
                                    if (task.panel) {
                                        fetch(`/api/episodes/${episodeId}`)
                                            .then(res => res.json())
                                            .then(data => {
                                                if (data.panels) setPanels(data.panels);
                                            })
                                            .catch(console.error);
                                    }
                                }}
                                onTaskClick={(task) => {
                                    if (task.type === 'AI_ANALYSIS') {
                                        handleAnalysisComplete(task);
                                    }
                                    if (task.type === 'AUDIO_DIRECTOR_APPLY') {
                                        setIsPlanDrawerOpen(true);
                                    }
                                }}
                            />
                        }
                    >
                        <Button
                            size="sm"
                            variant="ghost"
                            type="button"
                            onClick={() => setIsDirectorDialogOpen(true)}
                            className="mr-1 border border-white/10 text-white hover:bg-white/10"
                        >
                            <Clapperboard className="mr-1.5 h-4 w-4 text-emerald-400" />
                            导演检查
                        </Button>
                        <Button
                            size="sm"
                            variant="ghost"
                            type="button"
                            onClick={() => openResourceLibrary()}
                            className="mr-2 border border-white/10 text-white hover:bg-white/10"
                        >
                            <Library className="mr-1.5 h-4 w-4" />
                            资源库
                        </Button>
                    </EpisodeHeader>
                </div>
            </div>

            <div className="flex flex-1 overflow-hidden min-h-0">
                <main className="flex-1 flex flex-col h-full min-h-0 overflow-hidden">
                    <div className="border-b border-border/60 bg-background">
                        {/* Page header (Redesigned Toolbar) */}
                        <TopToolbar
                            episode={episode}
                            panels={panels}
                            isGenerating={isGenerating}
                            currentGeneratingPanelOrder={currentGeneratingPanelOrder}
                            isBatchOperating={isBatchOperating}
                            batchProgress={batchProgress}
                            isAnalyzingVideo={isAnalyzingVideo}
                            isExporting={isExporting}
                            isBatchMode={isBatchMode}
                            selectedPanelIds={selectedPanelIds}
                            onToggleBatchMode={() => {
                                if (!isBatchMode) {
                                    setIsBatchMode(true);
                                    setSelectedPanelIds(new Set(panels.map(p => p.id)));
                                } else {
                                    setIsBatchMode(false);
                                    setSelectedPanelIds(new Set());
                                }
                            }}
                            onSelectAll={() => {
                                if (selectedPanelIds.size === panels.length) {
                                    setSelectedPanelIds(new Set());
                                } else {
                                    setSelectedPanelIds(new Set(panels.map(p => p.id)));
                                }
                            }}
                            onRetryRejected={handleRetryRejectedPanels}
                            handleBatchGenerate={handleBatchGenerate}
                            onSmartVideoAdjust={handleSmartVideoAdjust}
                            perceptionCompressionEnabled={perceptionCompressionEnabled}
                            onPerceptionCompressionChange={setPerceptionCompressionEnabled}
                            onOpenPlan={() => setIsPlanDrawerOpen(true)}
                            onDeleteSelected={async () => {
                                if (!confirm(`确定要删除 ${selectedPanelIds.size} 个分镜吗？此操作无法撤销。`)) return;
                                try {
                                    const res = await fetch(`/api/episodes/${episodeId}/panels/batch-delete`, {
                                        method: "POST",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ panelIds: Array.from(selectedPanelIds) }),
                                    });
                                    if (!res.ok) {
                                        throw new Error("批量删除分镜失败");
                                    }
                                } catch (error) {
                                    console.error("Failed to batch delete panels:", error);
                                    toastRef.current.error("批量删除分镜失败");
                                    return;
                                }
                                toastRef.current.success(`已删除 ${selectedPanelIds.size} 个分镜`);
                                setSelectedPanelIds(new Set());
                                const episodeRes = await fetch(`/api/episodes/${episodeId}`);
                                if (episodeRes.ok) {
                                    const episodeData = await episodeRes.json();
                                    setEpisode(episodeData);
                                    const updatedPanels = episodeData.panels || [];
                                    setPanels(updatedPanels);
                                    setOriginalPanels(JSON.parse(JSON.stringify(updatedPanels)));
                                }
                            }}
                            onExport={handleExport}
                            viewMode={viewMode}
                            onViewModeChange={(mode) => {
                                setViewMode(mode);
                                syncViewMode(mode);
                            }}
                        />
                    </div>


                    {/* Main content area */}
                    {panels.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center p-8 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
                            <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/5 px-8 py-10 text-center text-white shadow-2xl">
                                <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-emerald-400/20 blur-3xl" />
                                <div className="absolute -left-16 bottom-[-80px] h-52 w-52 rounded-full bg-slate-500/30 blur-3xl" />
                                <div className="relative space-y-4">
                                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
                                        <LayoutGrid className="h-7 w-7 text-emerald-200" />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-semibold">暂无分镜</h3>
                                        <p className="text-sm text-slate-300 mt-2">
                                            先完成剧本解析，让系统生成第一批分镜草案。
                                        </p>
                                    </div>
                                    <Link href={`/episodes/${episodeId}/story`}>
                                        <Button className="bg-emerald-400 text-slate-900 hover:bg-emerald-300" type="button">
                                            前往剧本编辑
                                        </Button>
                                    </Link>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="flex-1 flex overflow-hidden min-h-0 bg-slate-950/5">
                            {/* Left: Preview + Timeline OR List View OR Card View */}
                            <div className="flex-1 flex flex-col min-w-0 bg-slate-50/80 min-h-0 relative border-r border-border/60">
                                {viewMode === "list" ? (
                                    <PanelListView
                                        panels={panels}
                                        selectedIndex={selectedPanelIndex}
                                        onSelect={handleSelectPanelIndex}
                                        aspectRatio={episode?.aspectRatio}
                                        characters={characters.characters}
                                        items={items.items}
                                        onInspectCharacter={(id) => {
                                            openResourceLibrary({ characterId: id });
                                        }}
                                        onInspectItem={(id) => {
                                            openResourceLibrary({ itemId: id });
                                        }}
                                        isGenerating={isGenerating}
                                        onDoubleClick={(index) => {
                                            handleSelectPanelIndex(index);
                                            setViewMode("focus");
                                            syncViewMode("focus");
                                        }}
                                        onRegenerateImage={(panelId) => {
                                            const panel = panels.find(p => p.id === panelId);
                                            if (panel) handleRegeneratePanel(panel);
                                        }}
                                        onDryRunImage={(panelId) => {
                                            const panel = panels.find(p => p.id === panelId);
                                            if (panel) handleDryRun(panel, 'image');
                                        }}
                                        onGenerateVideo={(panelId) => {
                                            const panel = panels.find(p => p.id === panelId);
                                            if (panel) handleGenerateVideo(episode?.videoModel || DEFAULT_VIDEO_MODEL, panel);
                                        }}
                                        onDryRunVideo={(panelId) => {
                                            const panel = panels.find(p => p.id === panelId);
                                            if (panel) handleDryRun(panel, 'video', episode?.videoModel || DEFAULT_VIDEO_MODEL);
                                        }}
                                        onDelete={(panelId) => {
                                            const panel = panels.find(p => p.id === panelId);
                                            if (panel) handleDeletePanel(panel);
                                        }}
                                        onSplit={(panelId) => {
                                            const panel = panels.find(p => p.id === panelId);
                                            if (panel) splitDialog.openSplitDialog(panel);
                                        }}
                                    />
                                ) : viewMode === "card" ? (
                                    <PanelCardView
                                        panels={panels}
                                        selectedIndex={selectedPanelIndex}
                                        onSelect={handleSelectPanelIndex}
                                        aspectRatio={episode?.aspectRatio}
                                        characters={characters.characters}
                                        items={items.items}
                                        onInspectCharacter={(id) => {
                                            openResourceLibrary({ characterId: id });
                                        }}
                                        onInspectItem={(id) => {
                                            openResourceLibrary({ itemId: id });
                                        }}
                                        isGenerating={isGenerating}
                                        onDoubleClick={(index) => {
                                            handleSelectPanelIndex(index);
                                            setViewMode("focus");
                                            syncViewMode("focus");
                                        }}
                                        onRegenerateImage={(panelId) => {
                                            const panel = panels.find(p => p.id === panelId);
                                            if (panel) handleRegeneratePanel(panel);
                                        }}
                                        onDryRunImage={(panelId) => {
                                            const panel = panels.find(p => p.id === panelId);
                                            if (panel) handleDryRun(panel, 'image');
                                        }}
                                        onGenerateVideo={(panelId) => {
                                            const panel = panels.find(p => p.id === panelId);
                                            if (panel) handleGenerateVideo(episode?.videoModel || DEFAULT_VIDEO_MODEL, panel);
                                        }}
                                        onDryRunVideo={(panelId) => {
                                            const panel = panels.find(p => p.id === panelId);
                                            if (panel) handleDryRun(panel, 'video', episode?.videoModel || DEFAULT_VIDEO_MODEL);
                                        }}
                                        onDelete={(panelId) => {
                                            const panel = panels.find(p => p.id === panelId);
                                            if (panel) handleDeletePanel(panel);
                                        }}
                                        onSplit={(panelId) => {
                                            const panel = panels.find(p => p.id === panelId);
                                            if (panel) splitDialog.openSplitDialog(panel);
                                        }}
                                    />
                                ) : (
                                    <>
                                        {/* Main preview */}
                                        <div className="flex-1 relative flex items-center justify-center p-6 overflow-hidden min-h-0">
                                            <div className="absolute inset-0">
                                                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(148,163,184,0.18),_transparent_60%)]" />
                                                <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom,_rgba(16,185,129,0.12),_transparent_55%)]" />
                                            </div>
                                            <div className="relative w-full h-full">
                                                <div className="absolute left-6 right-6 top-0 h-px bg-gradient-to-r from-transparent via-emerald-200/80 to-transparent" />
                                                <PanelPreviewCard

                                                    panel={selectedPanel}
                                                    panelIndex={selectedPanelIndex}
                                                    totalPanels={panels.length}
                                                    aspectRatio={episode?.aspectRatio}
                                                    episodeVideoModel={episode?.videoModel}
                                                    episodeImageModel={episode?.imageGenModel}
                                                    isGenerating={isGenerating}
                                                    regeneratingPanel={regeneratingPanel}
                                                    isVideoPlaying={isVideoPlaying}
                                                    generatingAudioPanel={generatingAudioPanel}
                                                    generatingVideoPanel={generatingVideoPanel}
                                                    selectedGenerationModel={episode?.videoModel || DEFAULT_VIDEO_MODEL}
                                                    onPrevPanel={() => {
                                                        if (selectedPanelIndex > 0) {
                                                            handleSelectPanelIndex(Math.max(0, selectedPanelIndex - 1));
                                                            setIsVideoPlaying(false);
                                                        }
                                                    }}
                                                    onNextPanel={() => {
                                                        if (selectedPanelIndex < panels.length - 1) {
                                                            handleSelectPanelIndex(Math.min(panels.length - 1, selectedPanelIndex + 1));
                                                            setIsVideoPlaying(false);
                                                        }
                                                    }}
                                                    onSetVideoPlaying={setIsVideoPlaying}
                                                    onGenerateAudio={handleGenerateAudio}
                                                    onGenerateVideo={(model) => handleGenerateVideo(model)}
                                                    generationProgress={selectedPanel ? taskProgressMap[selectedPanel.id] : undefined}
                                                    onPlayAudio={() => {
                                                        if (!selectedPanel?.audioUrl) return;
                                                        const audio = new Audio(selectedPanel.audioUrl);
                                                        audio.play();
                                                        toastRef.current.info("播放配音");
                                                    }}
                                                    onRegenerateImage={handleRegeneratePanel}
                                                    isRegeneratingImage={regeneratingPanel === selectedPanel?.id}
                                                    onDeletePanel={handleDeletePanel}
                                                    onExit={() => {
                                                        setViewMode("list");
                                                        syncViewMode("list");
                                                    }}
                                                    isDeletingPanel={deletingPanel === selectedPanel?.id}
                                                    onPanelChange={handlePanelChange}
                                                    onSavePanel={handleSavePanel}
                                                    hasUnsavedChanges={selectedPanelHasUnsavedChanges}
                                                    isSaving={isSavingSelectedPanel}
                                                    episodeId={episodeId}
                                                    panels={panels}
                                                    setPanels={setPanels}
                                                    refreshEpisode={refetchEpisode}
                                                    toast={toast}
                                                    setSelectedPanelId={setSelectedPanelId}
                                                />
                                            </div>
                                        </div>

                                        {/* Timeline */}
                                        <div className="shrink-0 border-t border-border/60 bg-background/80">
                                            <div className="flex items-center justify-between border-b border-border/50 bg-slate-200/60 px-4 py-2 text-xs text-muted-foreground">
                                                <div className="flex items-center gap-2">
                                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                                    时间轴
                                                </div>
                                                <span>拖动分镜可调整顺序</span>
                                            </div>
                                            <UnifiedTimeline
                                                panels={panels}
                                                selectedIndex={selectedPanelIndex}
                                                onSelect={handleSelectPanelIndex}
                                                isGenerating={isGenerating}
                                                regeneratingPanelId={regeneratingPanel}
                                                onReorder={handleReorderPanels}
                                                isBatchMode={isBatchMode}
                                                selectedPanelIds={selectedPanelIds}
                                                audioDirectorPlan={episode?.audioDirectorPlan}
                                                videoModel={episode?.videoModel || DEFAULT_VIDEO_MODEL}
                                                onToggleSelect={(panelId: string) => {
                                                    setSelectedPanelIds((prev) => {
                                                        const newSet = new Set(prev);
                                                        if (newSet.has(panelId)) {
                                                            newSet.delete(panelId);
                                                        } else {
                                                            newSet.add(panelId);
                                                        }
                                                        return newSet;
                                                    });
                                                }}
                                            />
                                        </div>
                                    </>
                                )}
                            </div>

                            {/* Right: Detail panel */}
                            {isDetailPanelOpen ? (
                                <div className="w-[640px] border-l border-border/60 bg-background/95 flex flex-col shrink-0">
                                    {selectedPanel && (
                                        <div className="flex flex-col gap-3 p-4 flex-1 min-h-0">
                                            <div className="flex-1 rounded-2xl border border-border/60 bg-background shadow-sm overflow-hidden">
                                                <PanelDetailTabs
                                                    panel={selectedPanel}
                                                    episodeId={episodeId}
                                                    videoModel={episode?.videoModel}
                                                    episodeVideoModel={episode?.videoModel}
                                                    episodeImageModel={episode?.imageGenModel}
                                                    characters={episode?.characters || []}
                                                    seriesItems={episode?.series?.items || []}
                                                    episodeItems={items.items}
                                                    storySummary={episode?.story?.storySummary}
                                                    onPanelChange={handlePanelChange}
                                                    onSavePanel={handleSavePanel}
                                                    hasUnsavedChanges={hasUnsavedChanges(selectedPanel.id)}
                                                    isSaving={savingPanel === selectedPanel.id}
                                                    onApprove={handleApprovePanel}
                                                    isApproving={approvingPanel === selectedPanel.id}
                                                    videoConfig={selectedVideoConfig}
                                                    onVideoConfigChange={handleVideoConfigChange}
                                                    onSmartVideoAdjust={handleSmartVideoAdjust}
                                                    onStartFrameChange={handleStartFrameChange}
                                                    isAnalyzingVideo={isAnalyzingVideo}
                                                    onKeyframesChange={handleKeyframesChange}
                                                    onOpenImageLightbox={(url, title) => {
                                                        setLightboxImage({ src: url, alt: title, title });
                                                    }}
                                                    onCollapse={() => setIsDetailPanelOpen(false)}
                                                    onGenerateShotTimelineGrid={handleGenerateShotTimelineGrid}
                                                    isGeneratingShotTimelineGrid={isGeneratingShotTimelineGrid}
                                                    onGridDryRun={async () => {
                                                        try {
                                                            const result = await handleGenerateShotTimelineGrid({ dryRun: true });
                                                            if (result.dryRunResult) {
                                                                handleDryRun(selectedPanel, 'grid_generation', undefined, {
                                                                    ...result.dryRunResult as any,
                                                                    referenceImages: (result.dryRunResult as any).referenceImages
                                                                });
                                                            }
                                                        } catch (e) {
                                                            // Error already handled in hook
                                                        }
                                                    }}
                                                    shotTimelinePlan={shotTimelinePlan}
                                                    shotTimelineGridImage={shotTimelineGridImage}
                                                    currentTotalDuration={currentTotalDuration}
                                                    recommendedTotalDuration={recommendedTotalDuration}
                                                    targetDuration={targetDuration}
                                                    isPlaying={isVideoPlaying}
                                                    onPlayChange={setIsVideoPlaying}
                                                    singleClipMode={getSingleClipModeFromEpisode(episode)}
                                                    onPanelUpdate={updatePanelViaAPI}
                                                    panels={panels}
                                                    setPanels={setPanels}
                                                    refreshEpisode={refetchEpisode}
                                                    toast={toast}
                                                    setSelectedPanelId={setSelectedPanelId}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="w-12 border-l border-border/60 bg-gradient-to-b from-slate-50 via-white to-slate-50 flex items-center justify-center shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setIsDetailPanelOpen(true)}
                                        className="h-9 w-9 rounded-full border border-border/60 bg-background/80 text-muted-foreground hover:text-foreground hover:bg-white transition-colors flex items-center justify-center shadow-sm"
                                        aria-label="展开分镜详情"
                                        title="展开分镜详情"
                                    >
                                        <ChevronLeft className="h-4 w-4" />
                                    </button>
                                </div>
                            )}
                        </div>
                    )
                    }

                    {/* Global Dry Run Dialog */}
                    <DryRunDialog
                        open={isDryRunOpen}
                        onOpenChange={setIsDryRunOpen}
                        data={dryRunData}
                        isLoading={isDryRunLoading}
                        onRun={handleRealRun}
                    />

                    {/* Smart Video Config Dialog */}
                    <SmartVideoConfigDialog
                        isOpen={showVideoConfigDialog}
                        onClose={() => setShowVideoConfigDialog(false)}
                        panels={panels}
                        configs={videoConfigsResult}
                        targetDuration={episode?.targetDuration ?? null}
                        onApply={(selectedIds, options) => applySmartConfig(selectedIds, options)}
                        isApplying={isApplyingVideoConfigs || isBatchOperating}
                        episodeId={episodeId}
                        audioDirectorPlan={episode?.audioDirectorPlan}
                    />
                    <DirectorDialog
                        isOpen={isDirectorDialogOpen}
                        onOpenChange={setIsDirectorDialogOpen}
                        episodeId={episodeId}
                        panels={episode?.panels}
                        onInsertPanel={handleInsertPanel}
                    />
                    {/* Split Panel Dialog */}
                    {splitDialog.splitDialogPanel && (
                        <PanelSplitDialog
                            isOpen={splitDialog.isOpen}
                            onOpenChange={(open) => {
                                if (!open) splitDialog.closeSplitDialog();
                            }}
                            panel={splitDialog.splitDialogPanel}
                            onSplit={splitDialog.handleSplit}
                            isSplitting={splitDialog.isSplitting}
                            toast={toast}
                        />
                    )}
                    {/* Resource Library Dialog */}
                    <ResourceLibraryDialog
                        isOpen={isResourceLibraryOpen}
                        onOpenChange={handleResourceLibraryOpenChange}
                        episodeId={episodeId}
                        seriesId={episode?.series?.id || null}
                        locations={locations.locations}
                        items={items.items}
                        characters={characters}
                        onAddLocation={locations.handleAddLocation}
                        onUpdateLocation={locations.handleUpdateLocation}
                        onAddItem={items.handleAddItem}
                        onUpdateItem={items.handleUpdateItem}
                        onRefreshLocations={locations.fetchLocations}
                        onRefreshItems={items.fetchItems}
                        onDeleteLocation={locations.handleDeleteLocation}
                        onDeleteItem={items.handleDeleteItem}
                        highlightCharacterId={highlightCharacterId}
                        highlightItemId={highlightItemId}
                    />

                    {/* Plan Drawer */}
                    <PlanDrawer
                        isOpen={isPlanDrawerOpen}
                        onClose={() => setIsPlanDrawerOpen(false)}
                        episodeId={episodeId}
                        episode={episode}
                        panels={panels}
                        currentTotalDuration={currentTotalDuration}
                        targetDuration={targetDuration}
                        audioSegmentStrategy={audioSegmentStrategy}
                        onAudioSegmentStrategyChange={setAudioSegmentStrategy}
                        onTargetDurationChange={handleTargetDurationChange}
                        onJumpToPanel={(panelId) => {
                            const index = panels.findIndex(panel => panel.id === panelId);
                            if (index >= 0) {
                                handleSelectPanelIndex(index);
                                setIsDetailPanelOpen(true);
                                setIsPlanDrawerOpen(false);
                            }
                        }}
                        onInsertPanel={async (action, insertAfterId) => {
                            try {
                                let newOrder = 0;
                                let sceneId: string | undefined = undefined;

                                if (insertAfterId && panels) {
                                    const prevPanel = panels.find(p => p.id === insertAfterId);
                                    if (prevPanel) {
                                        newOrder = prevPanel.order + 1;
                                        sceneId = prevPanel.sceneId ?? undefined;
                                    } else {
                                        // Fallback: insert at end
                                        const maxOrder = Math.max(...panels.map(p => p.order), -1);
                                        newOrder = maxOrder + 1;
                                    }
                                } else if (panels?.length) {
                                    // Insert at start
                                    newOrder = 0;
                                    sceneId = panels[0].sceneId ?? undefined;
                                }

                                const res = await fetch(`/api/episodes/${episodeId}/panels`, {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({
                                        action: action,
                                        order: newOrder,
                                        sceneId: sceneId,
                                    }),
                                });

                                if (!res.ok) {
                                    throw new Error("Failed to create panel");
                                }

                                const data = await res.json();
                                toastRef.current.success(`已插入新分镜 #${data.order}`);
                                refreshEpisodeData();
                            } catch (e) {
                                console.error(e);
                                toastRef.current.error("添加失败");
                            }
                        }}
                    />

                    {/* Image Lightbox */}
                    <ImageLightbox
                        image={lightboxImage}
                        onClose={() => setLightboxImage(null)}
                    />
                </main >
            </div >
        </div >
    );
}
