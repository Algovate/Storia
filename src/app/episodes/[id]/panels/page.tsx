"use client";

import { useState, useEffect, useRef, useCallback, use } from "react";
import Link from "next/link";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { Button, useToast } from "@/components/ui";

import {
    UnifiedTimeline,
    PanelDetailTabs,
    EpisodeHeader,
    SmartVideoConfigDialog,
    TopToolbar,
} from "@/components/episode";
import { PanelTimelineSection } from "@/components/episode/panel-detail/PanelTimelineSection";
import { PlanDrawer } from "@/components/episode/PlanDrawer";
import { TaskQueueMiniBar } from "@/components/episode/TaskQueueMiniBar";
import { ChevronLeft, Loader2, LayoutGrid, Library } from "lucide-react";
import { ResourceLibraryDialog } from "@/components/episode/resources/ResourceLibraryDialog";

import type { Episode, Panel } from "@/types/episode";
import { useSocket } from "@/hooks/useSocket";
import type { PanelUpdatePayload, BatchProgressPayload, TaskUpdatePayload } from "@/types/socket";
import { calculateEpisodeTimeline, getTotalDuration } from "@/lib/config/timeline";
import {
    usePanelEditor,
    usePanelGeneration,
    useBatchOperations,
    usePanelExport,
} from "@/hooks/panels";
import { useActionExpansion } from "@/hooks/panels/useActionExpansion";
import { useVideoConfig } from "@/hooks/panels/useVideoConfig";
import { PanelPreviewCard, PanelListView, PanelCardView } from "@/components/episode/panels";
import { calculatePanelStatistics } from "@/lib/panels/utils";
import { useLocations } from "@/hooks/useLocations";
import { useItems } from "@/hooks/useItems";
import { useCharacters } from "@/hooks/useCharacters";
import { getSingleClipModeFromEpisode } from "@/lib/video/utils/videoConfigUtils";
import { DEFAULT_VIDEO_MODEL } from "@/lib/config/constants";


interface PanelsPageProps {
    params: Promise<{ id: string }>;
}

export default function PanelsPage({ params }: PanelsPageProps) {
    const { id: episodeId } = use(params);

    // Core state
    const [isLoading, setIsLoading] = useState(true);
    const [episode, setEpisode] = useState<Episode | null>(null);
    const [panels, setPanels] = useState<Panel[]>([]);
    const [originalPanels, setOriginalPanels] = useState<Panel[]>([]);
    const [selectedPanelIndex, setSelectedPanelIndex] = useState(0);
    const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
    const [taskLastUpdate, setTaskLastUpdate] = useState<number>(0);
    const [isDetailPanelOpen, setIsDetailPanelOpen] = useState(true);
    const [isPlanDrawerOpen, setIsPlanDrawerOpen] = useState(false);
    const [isResourceLibraryOpen, setIsResourceLibraryOpen] = useState(false);
    const [viewMode, setViewMode] = useState<"focus" | "list" | "card">("card");
    const router = useRouter();
    const pathname = usePathname();
    const [highlightCharacterId, setHighlightCharacterId] = useState<string | null>(null);
    const [highlightItemId, setHighlightItemId] = useState<string | null>(null);

    // Refs
    const toast = useToast();
    const toastRef = useRef(toast);
    const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const singlePanelPollRef = useRef<NodeJS.Timeout | null>(null);

    // Derived state needed by hooks
    const selectedPanel = panels[selectedPanelIndex];

    const refreshEpisodeData = useCallback(() => {
        if (!episodeId) return;
        fetch(`/api/episodes/${episodeId}`)
            .then(res => res.json())
            .then(data => {
                setEpisode(data);
                if (data.panels) setPanels(data.panels);
            })
            .catch(console.error);
    }, [episodeId]);

    // Update a single panel without refreshing the entire page (for generation history selection)
    const handlePanelRefresh = useCallback((updatedPanel: Panel) => {
        setPanels(prev => prev.map(p => p.id === updatedPanel.id ? updatedPanel : p));
        setOriginalPanels(prev => prev.map(p => p.id === updatedPanel.id ? updatedPanel : p));
    }, []);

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

    // Hooks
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
        selectedPanelIndex,
        setSelectedPanelIndex,
        setEpisode: setEpisode as unknown as React.Dispatch<unknown>,
        toast,
    });

    // Derived state (must come after hooks that provide variables)
    const selectedPanelHasUnsavedChanges = selectedPanel ? hasUnsavedChanges(selectedPanel.id) : false;
    const isSavingSelectedPanel = selectedPanel ? savingPanel === selectedPanel.id : false;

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
        episodeId,
        panels,
        setPanels,
        setOriginalPanels,
        setEpisode: setEpisode as unknown as React.Dispatch<unknown>,
        selectedPanel,
        toast,
        setTaskLastUpdate,
    });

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
        handleGenerateShotTimelinePlan,
        handleGenerateShotTimelineGrid,
        isGeneratingShotTimelinePlan,
        isGeneratingShotTimelineGrid,
        shotTimelinePlan,
        shotTimelineGridImage,
    } = useVideoConfig({
        episodeId: episodeId,
        episode: episode,
        panels,
        setPanels,
        setOriginalPanels,
        setEpisode: setEpisode as unknown as React.Dispatch<unknown>,
        selectedPanel,
        toast,
        setTaskLastUpdate,
    });

    const skipConsistencyCheck = episode?.skipConsistencyCheck ?? true;

    const {
        selectedPanelIds,
        setSelectedPanelIds,
        isBatchMode,
        setIsBatchMode,
        isBatchOperating,
        batchProgress,
        setBatchProgress,
        handleBatchGenerate,
        generateBgmAndSfx,
        handleTaskUpdate: onBatchTaskUpdate, // For WebSocket-based task completion
        generateSpeech,
    } = useBatchOperations({
        episodeId: episodeId,
        episode: episode,
        skipConsistencyCheck,
        panels,
        setPanels,
        setEpisode: setEpisode as unknown as React.Dispatch<unknown>,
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

    // Batch detail enhancement handler
    // Batch detail enhancement handler (async task queue)
    const handleBatchEnhanceDetails = useCallback(async () => {
        const targetPanels = isBatchMode && selectedPanelIds.size > 0
            ? panels.filter(p => selectedPanelIds.has(p.id))
            : panels;

        if (targetPanels.length === 0) {
            toast.error("没有可增强的分镜");
            return;
        }

        if (isBatchOperating) {
            toast.warning("请等待当前批量操作完成");
            return;
        }

        try {
            const res = await fetch(`/api/episodes/${episodeId}/panels/batch-expand-action`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    panelIds: targetPanels.map(p => p.id)
                }),
            });

            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.error || "提交任务失败");
            }

            const result = await res.json();
            toast.success(`已提交 ${result.taskCount} 个细节增强任务到队列`);
            setTaskLastUpdate(Date.now());
        } catch (error) {
            const message = error instanceof Error ? error.message : "提交任务失败";
            toast.error(`批量增强失败: ${message}`);
        }
    }, [episodeId, isBatchMode, selectedPanelIds, panels, toast, setTaskLastUpdate, isBatchOperating]);

    // Smart Config apply handler
    const handleSmartConfigApply = useCallback(async (
        selectedIds: Set<string>,
        options?: { bgm: boolean; sfx: boolean; speech: boolean }
    ) => {
        await handleApplyVideoConfigs(selectedIds);

        // Queue BGM/SFX generation
        if (options && (options.bgm || options.sfx)) {
            await generateBgmAndSfx(selectedIds, options);
        }

        // Queue Speech generation
        if (options && options.speech) {
            const targetPanels = panels.filter(p => selectedIds.has(p.id));
            const speakablePanels = targetPanels.filter(p =>
                (p.dialogue && p.dialogue.trim()) || (p.narration && p.narration.trim())
            );

            if (speakablePanels.length > 0) {
                await generateSpeech(speakablePanels, "fill");
            }
        }
    }, [handleApplyVideoConfigs, generateBgmAndSfx, generateSpeech, panels]);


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
        const pollingInterval = pollingIntervalRef.current;
        const singlePanelPoll = singlePanelPollRef.current;
        return () => {
            if (pollingInterval) clearInterval(pollingInterval);
            if (singlePanelPoll) clearInterval(singlePanelPoll);
        };
    }, []);

    // Fetch episode data
    useEffect(() => {
        if (!episodeId) return;

        async function fetchEpisode() {
            try {
                const res = await fetch(`/api/episodes/${episodeId}`);
                if (!res.ok) throw new Error("Failed to fetch episode");
                const data = await res.json();
                setEpisode(data);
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
        fetchEpisode();
    }, [episodeId, initializeConfigs]);

    // Get URL search params for scene highlighting
    const searchParams = useSearchParams();
    const highlightSceneId = searchParams.get('highlightScene');
    const viewParam = searchParams.get('view');

    useEffect(() => {
        if (!viewParam) return;
        if (viewParam === "focus" || viewParam === "list" || viewParam === "card") {
            setViewMode(viewParam);
        }
    }, [viewParam]);

    // Handle scene highlighting from URL parameter
    useEffect(() => {
        if (!highlightSceneId || panels.length === 0) return;

        // Find panels for the highlighted scene
        const scenePanels = panels.filter(p => p.sceneId === highlightSceneId);
        if (scenePanels.length === 0) return;

        // Select the first panel of the scene
        const firstPanelIndex = panels.indexOf(scenePanels[0]);
        if (firstPanelIndex >= 0) {
            setSelectedPanelIndex(firstPanelIndex);

            // Scroll the panel into view in the timeline
            setTimeout(() => {
                const panelElement = document.querySelector(`[data-panel-id="${scenePanels[0].id}"]`);
                if (panelElement) {
                    panelElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    // Add a brief highlight animation
                    panelElement.classList.add('animate-pulse');
                    setTimeout(() => panelElement.classList.remove('animate-pulse'), 2000);
                }
            }, 100);

            toastRef.current.success(`已定位到场景的分镜 (共 ${scenePanels.length} 个)`);
        }
    }, [highlightSceneId, panels]);

    const panelsRef = useRef(panels);
    useEffect(() => {
        panelsRef.current = panels;
    }, [panels]);

    const handleTargetDurationChange = useCallback(async (value: number) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ targetDuration: value }),
            });
            if (!res.ok) throw new Error("Failed to update target duration");
            const updated = await res.json();
            setEpisode(updated);
            toastRef.current.success("目标时长已更新");
        } catch (error) {
            console.error("Failed to update target duration:", error);
            toastRef.current.error("目标时长更新失败");
            throw error;
        }
    }, [episodeId]);

    // Model change handlers
    const handleVideoModelChange = useCallback(async (model: string) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ videoModel: model }),
            });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || "Failed to update video model");
            }
            const updated = await res.json();
            setEpisode(updated);
            toastRef.current.success(`视频模型已切换至: ${model}`);
        } catch (error) {
            console.error("Failed to update video model:", error);
            const errorMessage = error instanceof Error ? error.message : "视频模型更新失败";
            toastRef.current.error(errorMessage);
            throw error;
        }
    }, [episodeId]);

    const handleImageModelChange = useCallback(async (model: string) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ imageGenModel: model }),
            });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || "Failed to update image model");
            }
            const updated = await res.json();
            setEpisode(updated);
            toastRef.current.success(`图像模型已切换至: ${model}`);
        } catch (error) {
            console.error("Failed to update image model:", error);
            const errorMessage = error instanceof Error ? error.message : "图像模型更新失败";
            toastRef.current.error(errorMessage);
            throw error;
        }
    }, [episodeId]);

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
                    keyframes: payload.keyframes ?? panel.keyframes,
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
    }, [isGenerating, setIsGenerating, setCurrentGeneratingPanelOrder]);

    const handleTaskUpdate = useCallback((payload: TaskUpdatePayload) => {
        // Update progress map for UI
        if (payload.panelId && payload.progress !== undefined) {
            const panelId = payload.panelId;
            setTaskProgressMap(prev => ({
                ...prev,
                [panelId]: payload.progress ?? 0,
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
        episodeId: episodeId,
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
                const response = await fetch(`/api/episodes/${episodeId}?timestamp=${Date.now()}`);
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
                    setEpisode(data);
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
                console.error("Failed to poll episode:", err);
            }
        }, 2000);

        return () => {
            if (pollingIntervalRef.current) {
                clearInterval(pollingIntervalRef.current);
                pollingIntervalRef.current = null;
            }
        };
    }, [isGenerating, episodeId, isSocketConnected, setIsGenerating, setCurrentGeneratingPanelOrder]);



    // Calculate panel statistics
    const panelStats = calculatePanelStatistics(panels);
    const { generatedCount, panelsWithAudio, panelsWithVideo, panelsWithSfx } = panelStats;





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
                episodeId={episodeId}
                episodeName={episode?.name}
                seriesId={episode?.series?.id}
                seriesName={episode?.series?.name}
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
                    onClick={() => setIsResourceLibraryOpen(true)}
                    className="mr-2"
                >
                    <Library className="mr-1.5 h-4 w-4" />
                    资源库
                </Button>
            </EpisodeHeader>

            <div className="flex flex-1 overflow-hidden min-h-0">
                <main className="flex-1 flex flex-col h-full min-h-0 overflow-hidden">
                    {/* Page header (Redesigned Toolbar) */}
                        <TopToolbar
                            episode={episode}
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
                            onVideoModelChange={handleVideoModelChange}
                            onImageModelChange={handleImageModelChange}
                            onBatchEnhanceDetails={handleBatchEnhanceDetails}
                            viewMode={viewMode}
                            onViewModeChange={(mode) => {
                                setViewMode(mode);
                                const params = new URLSearchParams(searchParams.toString());
                                params.set("view", mode);
                                router.replace(`${pathname}?${params.toString()}`);
                            }}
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
                                <Link href={`/episodes/${episodeId}/story`}>
                                    <Button>前往剧本编辑</Button>
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <div className="flex-1 flex overflow-hidden min-h-0">
                            {/* Left: Preview + Timeline OR List View OR Card View */}
                            <div className="flex-1 flex flex-col min-w-0 bg-muted/5 min-h-0 relative">
                                {viewMode === "list" ? (
                                    <PanelListView
                                        panels={panels}
                                        selectedIndex={selectedPanelIndex}
                                        onSelect={setSelectedPanelIndex}
                                        aspectRatio={episode?.aspectRatio}
                                        characters={characters.characters}
                                        items={items.items}
                                        onInspectCharacter={(id) => {
                                            setHighlightCharacterId(id);
                                            setIsResourceLibraryOpen(true);
                                        }}
                                        onInspectItem={(id) => {
                                            setHighlightItemId(id);
                                            setIsResourceLibraryOpen(true);
                                        }}
                                    />
                                ) : viewMode === "card" ? (
                                    <PanelCardView
                                        panels={panels}
                                        selectedIndex={selectedPanelIndex}
                                        onSelect={setSelectedPanelIndex}
                                        aspectRatio={episode?.aspectRatio}
                                        characters={characters.characters}
                                        items={items.items}
                                        onInspectCharacter={(id) => {
                                            setHighlightCharacterId(id);
                                            setIsResourceLibraryOpen(true);
                                        }}
                                        onInspectItem={(id) => {
                                            setHighlightItemId(id);
                                            setIsResourceLibraryOpen(true);
                                        }}
                                    />
                                ) : (
                                    <>
                                        {/* Timeline & Duration section */}
                                        {selectedPanel && (
                                            <PanelTimelineSection
                                                panel={selectedPanel}
                                                videoConfig={selectedVideoConfig}
                                                videoModel={episode?.videoModel}
                                                onVideoConfigChange={handleVideoConfigChange}
                                                singleClipMode={episode?.videoGenerationConfig?.singleClipMode}
                                            />
                                        )}

                                        {/* Main preview */}
                                        <div className="flex-1 relative flex items-center justify-center p-0 overflow-hidden min-h-0">
                                            <PanelPreviewCard
                                                panel={selectedPanel}
                                                panelIndex={selectedPanelIndex}
                                                totalPanels={panels.length}
                                                aspectRatio={episode?.aspectRatio}
                                                previewImageUrl={previewImageUrl}
                                                isGenerating={isGenerating}
                                                regeneratingPanel={regeneratingPanel}
                                                isVideoPlaying={isVideoPlaying}
                                                generatingAudioPanel={generatingAudioPanel}
                                                generatingVideoPanel={generatingVideoPanel}
                                                selectedGenerationModel={episode?.videoModel || DEFAULT_VIDEO_MODEL}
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
                                                onPanelChange={handlePanelChange}
                                                onSavePanel={handleSavePanel}
                                                hasUnsavedChanges={selectedPanelHasUnsavedChanges}
                                                isSaving={isSavingSelectedPanel}
                                                onEnhanceAction={handleEnhanceAction}
                                                isEnhancingAction={isEnhancingAction}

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
                                <div className="w-[640px] border-l bg-background flex flex-col shrink-0">
                                    {selectedPanel && (
                                        <PanelDetailTabs
                                            panel={selectedPanel}
                                            videoModel={episode?.videoModel}
                                            characters={episode?.characters || []}
                                            seriesItems={episode?.series?.items || []}
                                            episodeItems={items.items}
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
                                            onPreviewImageChange={setPreviewImageUrl}
                                            onCollapse={() => setIsDetailPanelOpen(false)}
                                            onGenerateShotTimelinePlan={handleGenerateShotTimelinePlan}
                                            onGenerateShotTimelineGrid={handleGenerateShotTimelineGrid}
                                            isGeneratingShotTimelinePlan={isGeneratingShotTimelinePlan}
                                            isGeneratingShotTimelineGrid={isGeneratingShotTimelineGrid}
                                            shotTimelinePlan={shotTimelinePlan}
                                            shotTimelineGridImage={shotTimelineGridImage}
                                            currentTotalDuration={currentTotalDuration}
                                            recommendedTotalDuration={recommendedTotalDuration}
                                            targetDuration={targetDuration}
                                            isPlaying={isVideoPlaying}
                                            onPlayChange={setIsVideoPlaying}
                                            singleClipMode={getSingleClipModeFromEpisode(episode)}
                                            onPanelUpdate={handlePanelRefresh}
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

                    {/* Smart Video Config Dialog */}
                    <SmartVideoConfigDialog
                        isOpen={showVideoConfigDialog}
                        onClose={() => setShowVideoConfigDialog(false)}
                        panels={panels}
                        configs={videoConfigsResult}
                        targetDuration={episode?.targetDuration ?? null}
                        onApply={async (selectedIds, options) => {
                            await handleApplyVideoConfigs(selectedIds);

                            const targetPanels = panels.filter(p => selectedIds.has(p.id));

                            // Queue BGM/SFX generation
                            if (options && (options.bgm || options.sfx)) {
                                await generateBgmAndSfx(selectedIds, options);
                            }

                            // Queue Speech generation
                            if (options && options.speech) {
                                // Filter for panels that have speakable text (dialogue or narration)
                                // We need to import isSpeakableText or implement a simple check here.
                                // Since we don't have isSpeakableText imported in this file and it's a util, 
                                // we can filter by checking if dialogue or narration exists and is not empty.
                                // However, useBatchOperations's generateSpeech (generateAudio) already does speakable check if called via handleBatchGenerate.
                                // But here we call it directly. The generateAudio function in useBatchOperations sends to API. 
                                // The API might not filter silent panels if we force them?
                                // Actually, earlier I saw handleBatchGenerate does the filtering. generateAudio just sends the list.
                                // So we SHOULD filter here to be safe and consistent.

                                const speakablePanels = targetPanels.filter(p => (p.dialogue && p.dialogue.trim()) || (p.narration && p.narration.trim()));

                                if (speakablePanels.length > 0) {
                                    // Defaulting to 'fill' mode to avoid overwriting existing work unless forced elsewhere
                                    await generateSpeech(speakablePanels, "fill");
                                }
                            }
                        }}
                        isApplying={isApplyingVideoConfigs || isBatchOperating}
                        episodeId={episodeId}
                        audioDirectorPlan={episode?.audioDirectorPlan}
                    />
                    {/* Resource Library Dialog */}
                    <ResourceLibraryDialog
                        isOpen={isResourceLibraryOpen}
                        onOpenChange={(open) => {
                            setIsResourceLibraryOpen(open);
                            if (!open) {
                                setHighlightCharacterId(null);
                                setHighlightItemId(null);
                            }
                        }}
                        episodeId={episodeId}
                        seriesId={episode?.series?.id || null}
                        locations={locations.locations}
                        items={items.items}
                        characters={characters}
                        onAddLocation={locations.handleAddLocation}
                        onUpdateLocation={locations.handleUpdateLocation}
                        onAddItem={items.handleAddItem}
                        onUpdateItem={items.handleUpdateItem}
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
                                setSelectedPanelIndex(index);
                                setIsDetailPanelOpen(true);
                                setIsPlanDrawerOpen(false);
                            }
                        }}
                    />
                </main >
            </div >
        </div >
    );
}
