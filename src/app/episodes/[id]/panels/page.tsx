"use client";

import { useState, useEffect, useRef, useCallback, use } from "react";
import Link from "next/link";
import { Button, useToast, ToastContainer } from "@/components/ui";

import {
    UnifiedTimeline,
    PanelDetailTabs,
    EpisodeHeader,
    SmartVideoConfigDialog,
    TopToolbar,
} from "@/components/episode";
import { PlanDrawer } from "@/components/episode/PlanDrawer";
import { TaskQueuePanel } from "@/components/episode/TaskQueuePanel";
import { ChevronLeft, Loader2, LayoutGrid } from "lucide-react";

import type { Episode, Panel } from "@/types/episode";
import { useSocket } from "@/hooks/useSocket";
import type { PanelUpdatePayload, BatchProgressPayload, TaskUpdatePayload } from "@/types/socket";
import { calculateEpisodeTimeline, getTotalDuration } from "@/lib/timelineConfig";
import {
    usePanelEditor,
    usePanelGeneration,
    useBatchOperations,
    usePanelExport,
} from "@/hooks/panels";
import { useVideoConfig } from "@/hooks/panels/useVideoConfig";
import { PanelPreviewCard } from "@/components/episode/panels";


interface PanelsPageProps {
    params: Promise<{ id: string }>;
}

export default function PanelsPage({ params }: PanelsPageProps) {
    const { id: projectId } = use(params);

    // Core state
    const [isLoading, setIsLoading] = useState(true);
    const [project, setProject] = useState<Episode | null>(null);
    const [panels, setPanels] = useState<Panel[]>([]);
    const [originalPanels, setOriginalPanels] = useState<Panel[]>([]);
    const [selectedPanelIndex, setSelectedPanelIndex] = useState(0);
    const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
    const [taskLastUpdate, setTaskLastUpdate] = useState<number>(0);
    const [isDetailPanelOpen, setIsDetailPanelOpen] = useState(true);
    const [isPlanDrawerOpen, setIsPlanDrawerOpen] = useState(false);

    // Refs
    const toast = useToast();
    const toastRef = useRef(toast);
    const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const singlePanelPollRef = useRef<NodeJS.Timeout | null>(null);

    // Derived state
    const selectedPanel = panels[selectedPanelIndex];

    // Hooks
    const {
        savingPanel,
        deletingPanel,
        hasUnsavedChanges,
        handlePanelChange,
        handleSavePanel,
        handleDeletePanel,
        handleReorderPanels,
        handleInsertPanelFromImage,
    } = usePanelEditor({
        projectId,
        panels,
        setPanels,
        originalPanels,
        setOriginalPanels,
        selectedPanel,
        selectedPanelIndex,
        setSelectedPanelIndex,
        setProject: setProject as unknown as React.Dispatch<unknown>,
        toast,
    });

    const {
        isGenerating,
        setIsGenerating,
        regeneratingPanel,
        approvingPanel,
        generatingAudioPanel,
        currentGeneratingPanelOrder,
        setCurrentGeneratingPanelOrder,
        handleRegeneratePanel,
        handleApprovePanel,
        handleGenerateAudio,
        handleRetryRejectedPanels,
    } = usePanelGeneration({
        projectId,
        panels,
        setPanels,
        setOriginalPanels,
        setProject: setProject as unknown as React.Dispatch<unknown>,
        selectedPanel,
        toast,
        setTaskLastUpdate,
    });

    const {
        videoConfigs,
        generatingVideoPanel,
        isAnalyzingVideo,
        isGeneratingEndFrame,
        showVideoConfigDialog,
        setShowVideoConfigDialog,
        videoConfigsResult,
        isApplyingVideoConfigs,
        audioSegmentStrategy,
        setAudioSegmentStrategy,
        initializeConfigs,
        handleGenerateVideo,
        handleGenerateEndFrame,
        handleStartFrameChange,
        handleVideoConfigChange,
        handleSmartVideoAdjust,
        handleApplyVideoConfigs,
        handleAnalysisComplete,
    } = useVideoConfig({
        episodeId: projectId,
        episode: project,
        panels,
        setPanels,
        setOriginalPanels,
        setEpisode: setProject as unknown as React.Dispatch<unknown>,
        selectedPanel,
        toast,
        setTaskLastUpdate,
    });

    const skipConsistencyCheck = project?.skipConsistencyCheck ?? true;

    const {
        selectedPanelIds,
        setSelectedPanelIds,
        isBatchMode,
        setIsBatchMode,
        isBatchOperating,
        batchProgress,
        setBatchProgress,
        handleBatchGenerate,
        handleTaskUpdate: onBatchTaskUpdate, // For WebSocket-based task completion
    } = useBatchOperations({
        episodeId: projectId,
        episode: project,
        skipConsistencyCheck,
        panels,
        setPanels,
        setProject: setProject as unknown as React.Dispatch<unknown>,
        videoConfigs,
        setIsGenerating,
        setCurrentGeneratingPanelOrder,
        toast,
        setTaskLastUpdate,
    });

    const {
        isExporting,
        handleExport,
    } = usePanelExport({
        projectId,
        panels,
        toast,
        setTaskLastUpdate,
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
    const targetDuration = project?.targetDuration ?? null;

    // State for media playback
    const [isVideoPlaying, setIsVideoPlaying] = useState(false);
    // Reset video playback when switching panels
    useEffect(() => {
        setIsVideoPlaying(false);
    }, [selectedPanelIndex]);

    useEffect(() => {
        setPreviewImageUrl(null);
    }, [selectedPanel?.id]);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    // Cleanup intervals on unmount
    useEffect(() => {
        return () => {
            if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
            if (singlePanelPollRef.current) clearInterval(singlePanelPollRef.current);
        };
    }, []);

    // Fetch project data
    useEffect(() => {
        if (!projectId) return;

        async function fetchProject() {
            try {
                const res = await fetch(`/api/episodes/${projectId}`);
                if (!res.ok) throw new Error("Failed to fetch project");
                const data = await res.json();
                setProject(data);
                const fetchedPanels = data.panels || [];
                setPanels(fetchedPanels);
                setOriginalPanels(JSON.parse(JSON.stringify(fetchedPanels)));

                // Initialize video configs
                initializeConfigs(fetchedPanels, data.videoGenerationConfig);
            } catch {
                toastRef.current.error("加载剧集失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectId]);

    const panelsRef = useRef(panels);
    useEffect(() => {
        panelsRef.current = panels;
    }, [panels]);

    const handleTargetDurationChange = useCallback(async (value: number) => {
        try {
            const res = await fetch(`/api/episodes/${projectId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ targetDuration: value }),
            });
            if (!res.ok) throw new Error("Failed to update target duration");
            const updated = await res.json();
            setProject(updated);
            toastRef.current.success("目标时长已更新");
        } catch (error) {
            console.error("Failed to update target duration:", error);
            toastRef.current.error("目标时长更新失败");
            throw error;
        }
    }, [projectId]);

    // Model change handlers
    const handleVideoModelChange = useCallback(async (model: string) => {
        try {
            const res = await fetch(`/api/episodes/${projectId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ videoModel: model }),
            });
            if (!res.ok) throw new Error("Failed to update video model");
            const updated = await res.json();
            setProject(updated);
            toastRef.current.success(`视频模型已切换至: ${model}`);
        } catch (error) {
            console.error("Failed to update video model:", error);
            toastRef.current.error("视频模型更新失败");
            throw error;
        }
    }, [projectId]);

    const handleImageModelChange = useCallback(async (model: string) => {
        try {
            const res = await fetch(`/api/episodes/${projectId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ imageGenModel: model }),
            });
            if (!res.ok) throw new Error("Failed to update image model");
            const updated = await res.json();
            setProject(updated);
            toastRef.current.success(`图像模型已切换至: ${model}`);
        } catch (error) {
            console.error("Failed to update image model:", error);
            toastRef.current.error("图像模型更新失败");
            throw error;
        }
    }, [projectId]);

    // Track task progress for long-running tasks (like video chains)
    const [taskProgressMap, setTaskProgressMap] = useState<Record<string, number>>({});

    // WebSocket handlers for real-time panel updates
    const handlePanelUpdate = useCallback((payload: PanelUpdatePayload) => {
        setPanels(prev => prev.map(panel =>
            panel.id === payload.panelId
                ? {
                    ...panel,
                    status: payload.status as Panel["status"],
                    imageUrl: payload.imageUrl ?? panel.imageUrl,
                    audioUrl: payload.audioUrl ?? panel.audioUrl,
                    videoUrl: payload.videoUrl ?? panel.videoUrl,
                    errorMessage: payload.errorMessage ?? panel.errorMessage,
                }
                : panel
        ));

        // Check if generation is complete (no more GENERATING/CHECKING panels)
        const stillGenerating = panelsRef.current.some(p =>
            p.status === "GENERATING" || p.status === "CHECKING"
        );
        if (!stillGenerating && isGenerating) {
            setIsGenerating(false);
            setCurrentGeneratingPanelOrder(null);
            toastRef.current.success("生成任务结束");
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isGenerating]);

    const handleTaskUpdate = useCallback((payload: TaskUpdatePayload) => {
        // Update progress map for UI
        if (payload.panelId && payload.progress !== undefined) {
            setTaskProgressMap(prev => ({
                ...prev,
                [payload.panelId!]: payload.progress!
            }));
        }
        // Forward to useBatchOperations for task completion
        onBatchTaskUpdate(payload);
    }, [onBatchTaskUpdate]);

    const handleBatchProgress = useCallback((payload: BatchProgressPayload) => {
        setBatchProgress({
            current: payload.current,
            total: payload.total,
            type: payload.type,
            currentPanelOrder: payload.currentPanelOrder || 0,
        });
        if (payload.currentPanelOrder) {
            setCurrentGeneratingPanelOrder(payload.currentPanelOrder);
        }
    }, [setBatchProgress, setCurrentGeneratingPanelOrder]);

    // Initialize WebSocket connection
    const { isConnected: isSocketConnected } = useSocket({
        episodeId: projectId,
        onPanelUpdate: handlePanelUpdate,
        onTaskUpdate: handleTaskUpdate,
        onBatchProgress: handleBatchProgress,
        enabled: true,
    });

    // Fallback polling - only active when WebSocket is disconnected and generation is running
    useEffect(() => {
        // Skip polling if WebSocket is connected - we get real-time updates
        if (isSocketConnected) {
            if (pollingIntervalRef.current) {
                clearInterval(pollingIntervalRef.current);
                pollingIntervalRef.current = null;
            }
            return;
        }

        if (!isGenerating) return;

        // Poll for updates as fallback
        pollingIntervalRef.current = setInterval(async () => {
            try {
                const response = await fetch(`/api/episodes/${projectId}?timestamp=${Date.now()}`);
                if (response.ok) {
                    const data = await response.json();
                    const newPanels = data.panels || [];
                    const completedCount = newPanels.filter((p: Panel) => p.imageUrl || p.status === "APPROVED").length;

                    // Find currently generating panel
                    const generatingPanel = newPanels.find((p: Panel) =>
                        p.status === "GENERATING" || p.status === "CHECKING"
                    );
                    if (generatingPanel) {
                        setCurrentGeneratingPanelOrder(generatingPanel.order + 1);
                    } else {
                        setCurrentGeneratingPanelOrder(null);
                    }

                    setPanels(newPanels);
                    setProject(data);
                    setOriginalPanels(JSON.parse(JSON.stringify(newPanels)));

                    if (!generatingPanel) {
                        setIsGenerating(false);
                        setCurrentGeneratingPanelOrder(null);
                        if (pollingIntervalRef.current) {
                            clearInterval(pollingIntervalRef.current);
                            pollingIntervalRef.current = null;
                        }
                        // Only show success message if we actually have new completed items
                        const currentCompleted = panelsRef.current.filter((p) => p.imageUrl || p.status === "APPROVED").length;
                        if (completedCount > currentCompleted) {
                            toastRef.current.success("生成任务结束");
                        }
                    }
                }
            } catch (err) {
                console.error("Failed to poll project:", err);
            }
        }, 2000);

        return () => {
            if (pollingIntervalRef.current) {
                clearInterval(pollingIntervalRef.current);
                pollingIntervalRef.current = null;
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isGenerating, projectId, isSocketConnected]);



    const generatedCount = panels.filter((p) => p.imageUrl || p.status === "APPROVED").length;
    const panelsWithAudio = panels.filter((p) => p.audioUrl).length; // Speech
    const panelsWithVideo = panels.filter((p) => p.videoUrl).length;
    // Calculate panels with SFX (check if any sound effect has a trackId)
    const panelsWithSfx = panels.filter((p) => {
        try {
            if (!p.soundDesignSpec) return false;
            let spec;
            if (typeof p.soundDesignSpec === 'string') {
                spec = JSON.parse(p.soundDesignSpec);
            } else {
                spec = p.soundDesignSpec;
            }
            // Check for BGM or SFX with trackId
            const hasBgm = spec.bgm?.trackId && spec.bgm.action === 'start';
            const hasSfx = spec.soundEffects?.some((s: any) => s.trackId);
            return hasBgm || hasSfx;
        } catch {
            return false;
        }
    }).length;





    // Loading state
    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }






    return (
        <div className="h-screen w-full bg-background flex flex-col overflow-hidden">
            <EpisodeHeader
                projectId={projectId}
                projectName={project?.name}
                seriesId={project?.series?.id}
                seriesName={project?.series?.name}
            />

            <div className="flex flex-1 overflow-hidden min-h-0">
                <main className="flex-1 flex flex-col h-full min-h-0 overflow-hidden">
                    {/* Page header (Redesigned Toolbar) */}
                    <TopToolbar
                        project={project}
                        panels={panels}
                        generatedCount={generatedCount}
                        panelsWithAudio={panelsWithAudio}
                        panelsWithSfx={panelsWithSfx}
                        panelsWithVideo={panelsWithVideo}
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
                        onOpenPlan={() => setIsPlanDrawerOpen(true)}
                        onDeleteSelected={async () => {
                            if (!confirm(`确定要删除 ${selectedPanelIds.size} 个分镜吗？此操作无法撤销。`)) return;
                            try {
                                const res = await fetch(`/api/episodes/${projectId}/panels/batch-delete`, {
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
                            const projectRes = await fetch(`/api/episodes/${projectId}`);
                            if (projectRes.ok) {
                                const projectData = await projectRes.json();
                                setProject(projectData);
                                const updatedPanels = projectData.panels || [];
                                setPanels(updatedPanels);
                                setOriginalPanels(JSON.parse(JSON.stringify(updatedPanels)));
                            }
                        }}
                        onExport={handleExport}
                        onVideoModelChange={handleVideoModelChange}
                        onImageModelChange={handleImageModelChange}
                    />

                    {/* Main content area */}
                    {panels.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center p-8 bg-muted/10">
                            <div className="text-center max-w-sm">
                                <div className="h-16 w-16 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
                                    <LayoutGrid className="h-8 w-8 text-muted-foreground/50" />
                                </div>
                                <h3 className="text-lg font-medium mb-2">暂无分镜</h3>
                                <p className="text-sm text-muted-foreground mb-6">
                                    请先在故事页面解析故事以生成分镜内容
                                </p>
                                <Link href={`/episodes/${projectId}/story`}>
                                    <Button>前往剧本编排</Button>
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <div className="flex-1 flex overflow-hidden min-h-0">
                            {/* Left: Preview + Timeline */}
                            <div className="flex-1 flex flex-col min-w-0 bg-muted/5 min-h-0">




                                {/* Main preview */}
                                <div className="flex-1 relative flex items-center justify-center p-0 overflow-hidden min-h-0">
                                    <PanelPreviewCard
                                        panel={selectedPanel}
                                        panelIndex={selectedPanelIndex}
                                        totalPanels={panels.length}
                                        aspectRatio={project?.aspectRatio}
                                        previewImageUrl={previewImageUrl}
                                        isGenerating={isGenerating}
                                        regeneratingPanel={regeneratingPanel}
                                        isVideoPlaying={isVideoPlaying}
                                        generatingAudioPanel={generatingAudioPanel}
                                        generatingVideoPanel={generatingVideoPanel}
                                        selectedGenerationModel={project?.videoModel || 'volcengine-seedance'}
                                        onPrevPanel={() => {
                                            if (selectedPanelIndex > 0) {
                                                setSelectedPanelIndex(Math.max(0, selectedPanelIndex - 1));
                                                setIsVideoPlaying(false);
                                            }
                                        }}
                                        onNextPanel={() => {
                                            if (selectedPanelIndex < panels.length - 1) {
                                                setSelectedPanelIndex(Math.min(panels.length - 1, selectedPanelIndex + 1));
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
                                        isDeletingPanel={deletingPanel === selectedPanel?.id}

                                    />
                                </div>

                                {/* Timeline */}
                                <div className="shrink-0 border-t bg-background">
                                    <UnifiedTimeline
                                        panels={panels}
                                        selectedIndex={selectedPanelIndex}
                                        onSelect={setSelectedPanelIndex}
                                        isGenerating={isGenerating}
                                        regeneratingPanelId={regeneratingPanel}
                                        onReorder={handleReorderPanels}
                                        isBatchMode={isBatchMode}
                                        selectedPanelIds={selectedPanelIds}
                                        audioDirectorPlan={project?.audioDirectorPlan}
                                        videoModel={project?.videoModel || 'volcengine-seedance'}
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
                            </div>

                            {/* Right: Detail panel */}
                            {isDetailPanelOpen ? (
                                <div className="w-[480px] border-l bg-background flex flex-col shrink-0">
                                    {selectedPanel && (
                                        <PanelDetailTabs
                                            panel={selectedPanel}
                                            videoModel={project?.videoModel}
                                            characters={project?.characters || []}
                                            onPanelChange={handlePanelChange}
                                            onSavePanel={handleSavePanel}
                                            hasUnsavedChanges={hasUnsavedChanges(selectedPanel.id)}
                                            isSaving={savingPanel === selectedPanel.id}
                                            onApprove={handleApprovePanel}
                                            isApproving={approvingPanel === selectedPanel.id}
                                            videoConfig={selectedVideoConfig}
                                            onVideoConfigChange={handleVideoConfigChange}
                                            onSmartVideoAdjust={handleSmartVideoAdjust}
                                            onGenerateEndFrame={handleGenerateEndFrame}
                                            onStartFrameChange={handleStartFrameChange}
                                            isAnalyzingVideo={isAnalyzingVideo}
                                            isGeneratingEndFrame={isGeneratingEndFrame}
                                            onPreviewImageChange={setPreviewImageUrl}
                                            onInsertPanel={(imageUrl) => {
                                                if (!selectedPanel) return;
                                                handleInsertPanelFromImage(imageUrl, selectedPanel.order + 1, selectedPanel.id);
                                            }}
                                            onCollapse={() => setIsDetailPanelOpen(false)}
                                            currentTotalDuration={currentTotalDuration}
                                            recommendedTotalDuration={recommendedTotalDuration}
                                            targetDuration={targetDuration}
                                            recommendedCount={videoConfigsResult.length}
                                            panelCount={panels.length}
                                        />
                                    )}
                                </div>
                            ) : (
                                <div className="w-10 border-l bg-muted/10 flex items-center justify-center shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setIsDetailPanelOpen(true)}
                                        className="h-8 w-8 rounded-md border border-border/60 bg-background/70 text-muted-foreground hover:text-foreground hover:bg-background transition-colors flex items-center justify-center"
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

                    {/* Task Queue */}
                    <TaskQueuePanel
                        projectId={projectId}
                        lastUpdate={taskLastUpdate}
                        placement="floating"
                        id="task-queue"
                        onTaskComplete={(task) => {
                            // Handle AI Analysis completion
                            if (task.type === 'AI_ANALYSIS') {
                                handleAnalysisComplete(task);
                            }

                            // Refetch panels when a task completes
                            if (task.panel) {
                                fetch(`/api/episodes/${projectId}`)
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



                    {/* Smart Video Config Dialog */}
                    <SmartVideoConfigDialog
                        isOpen={showVideoConfigDialog}
                        onClose={() => setShowVideoConfigDialog(false)}
                        panels={panels}
                        configs={videoConfigsResult}
                        targetDuration={project?.targetDuration ?? null}
                        onApply={handleApplyVideoConfigs}
                        isApplying={isApplyingVideoConfigs}
                        projectId={projectId}
                        audioDirectorPlan={project?.audioDirectorPlan}
                    />
                    <PlanDrawer
                        isOpen={isPlanDrawerOpen}
                        onClose={() => setIsPlanDrawerOpen(false)}
                        projectId={projectId}
                        project={project}
                        panels={panels}
                        currentTotalDuration={currentTotalDuration}
                        targetDuration={targetDuration}
                        audioSegmentStrategy={audioSegmentStrategy}
                        onAudioSegmentStrategyChange={setAudioSegmentStrategy}
                        onTargetDurationChange={handleTargetDurationChange}
                        onJumpToPanel={(panelId) => {
                            const index = panels.findIndex(panel => panel.id === panelId);
                            if (index >= 0) {
                                setSelectedPanelIndex(index);
                                setIsDetailPanelOpen(true);
                                setIsPlanDrawerOpen(false);
                            }
                        }}
                    />
                </main >
            </div >
            <ToastContainer toasts={toast.toasts} onClose={toast.removeToast} />
        </div >
    );
}
