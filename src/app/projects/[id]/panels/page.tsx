"use client";

import { useState, useEffect, useRef, useCallback, use } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button, useToast, Badge } from "@/components/ui";

import {
    UnifiedTimeline,
    PanelDetailTabs,
    QuickExportBar,
    ProjectHeader,
    ComicModeBadge,
    SmartVideoConfigDialog,
} from "@/components/project";
import { TaskQueuePanel } from "@/components/project/TaskQueuePanel";
import {
    Loader2, Wand2, Image as ImageIcon,
    Music, Video, ChevronLeft, ChevronRight, LayoutGrid, RotateCcw,
    CheckSquare, Square, Trash2 as TrashIcon, Play, Sparkles, XCircle
} from "lucide-react";

import { isSpeakableText } from "@/lib/ttsUtils";
import { cn } from "@/lib/utils";
import type { Project, Panel, SoundDesignSpec } from "@/types/project";
import { ASPECT_RATIOS, type AspectRatioValue } from "@/lib/constants";
import { parseSoundDesignSpec, serializeSoundDesignSpec, getBgmMoodFromPanel, getBPMRangeForMood } from "@/lib/soundDesign";
import type { VideoDirectorConfig } from "@/components/project/SmartVideoConfigDialog";
import { useSocket } from "@/hooks/useSocket";
import type { PanelUpdatePayload, BatchProgressPayload } from "@/types/socket";
// Panel hooks - ready for gradual integration
import {
    usePanelEditor,
    usePanelGeneration,
    useVideoConfig,
    useBatchOperations,
} from "@/hooks/panels";
import { GenerationToolbar, PanelPreviewCard } from "@/components/project/panels";

interface PanelsPageProps {
    params: Promise<{ id: string }>;
}

interface VideoConfig {
    duration: number;
    cameraMotion: string;
    transitionType: string;
    bgmMood: string; // Deprecated: kept for UI compatibility, should use soundDesignSpec
}




export default function PanelsPage({ params }: PanelsPageProps) {
    const { id: projectId } = use(params);

    // Core state
    const [isLoading, setIsLoading] = useState(true);
    const [project, setProject] = useState<Project | null>(null);
    const [panels, setPanels] = useState<Panel[]>([]);
    const [originalPanels, setOriginalPanels] = useState<Panel[]>([]);
    const [selectedPanelIndex, setSelectedPanelIndex] = useState(0);

    // Edit state
    const [savingPanel, setSavingPanel] = useState<string | null>(null);
    const [deletingPanel, setDeletingPanel] = useState<string | null>(null);

    // Generation state
    const [isGenerating, setIsGenerating] = useState(false);
    const [regeneratingPanel, setRegeneratingPanel] = useState<string | null>(null);
    const [approvingPanel, setApprovingPanel] = useState<string | null>(null);

    // Media generation state
    const [generatingAudioPanel, setGeneratingAudioPanel] = useState<string | null>(null);
    const [generatingVideoPanel, setGeneratingVideoPanel] = useState<string | null>(null);
    const [taskLastUpdate, setTaskLastUpdate] = useState<number>(0);
    const [currentGeneratingPanelOrder, setCurrentGeneratingPanelOrder] = useState<number | null>(null);
    const [isBatchOperating, setIsBatchOperating] = useState(false);
    const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0, type: "", currentPanelOrder: 0 });

    // Video config state
    const [videoConfigs, setVideoConfigs] = useState<Map<string, VideoConfig>>(new Map());

    // Derived state (Moved up for scoping)
    const selectedPanel = panels[selectedPanelIndex];
    const selectedVideoConfig = selectedPanel ? videoConfigs.get(selectedPanel.id) : undefined;

    // State for media playback
    const [isVideoPlaying, setIsVideoPlaying] = useState(false);
    const [selectedGenerationModel, setSelectedGenerationModel] = useState<string>('local-ffmpeg');

    // Reset video playback when switching panels
    useEffect(() => {
        setIsVideoPlaying(false);
        // Sync selected model with panel's existing model or default to local-ffmpeg
        if (selectedPanel?.videoModel) {
            setSelectedGenerationModel(selectedPanel.videoModel);
        }
    }, [selectedPanelIndex, selectedPanel?.videoModel]);

    // Batch selection state
    const [selectedPanelIds, setSelectedPanelIds] = useState<Set<string>>(new Set());
    const [isBatchMode, setIsBatchMode] = useState(false);

    // Smart video config state
    const [isAnalyzingVideo, setIsAnalyzingVideo] = useState(false);
    const [showVideoConfigDialog, setShowVideoConfigDialog] = useState(false);
    const [videoConfigsResult, setVideoConfigsResult] = useState<VideoDirectorConfig[]>([]);
    const [isApplyingVideoConfigs, setIsApplyingVideoConfigs] = useState(false);

    // Refs
    const toast = useToast();
    const toastRef = useRef(toast);
    const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const singlePanelPollRef = useRef<NodeJS.Timeout | null>(null);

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
                const res = await fetch(`/api/projects/${projectId}`);
                if (!res.ok) throw new Error("Failed to fetch project");
                const data = await res.json();
                setProject(data);
                const fetchedPanels = data.panels || [];
                setPanels(fetchedPanels);
                setOriginalPanels(JSON.parse(JSON.stringify(fetchedPanels)));

                // Initialize video configs
                const configs = new Map<string, VideoConfig>();
                fetchedPanels.forEach((p: Panel) => {
                    // Use helper function to get BGM mood (prefers soundDesignSpec over deprecated bgmMood)
                    const bgmMood = getBgmMoodFromPanel(p) || "calm";
                    configs.set(p.id, {
                        duration: p.videoDuration || 5,
                        cameraMotion: p.cameraMotion || "static",
                        transitionType: p.transitionType || "cut",
                        bgmMood,
                    });
                });
                setVideoConfigs(configs);
            } catch {
                toastRef.current.error("加载项目失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId]);

    const panelsRef = useRef(panels);
    useEffect(() => {
        panelsRef.current = panels;
    }, [panels]);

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
    }, [isGenerating]);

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
    }, []);

    // Initialize WebSocket connection
    const { isConnected: isSocketConnected } = useSocket({
        projectId,
        onPanelUpdate: handlePanelUpdate,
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
                const response = await fetch(`/api/projects/${projectId}?timestamp=${Date.now()}`);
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
    }, [isGenerating, projectId, isSocketConnected]);



    const generatedCount = panels.filter((p) => p.imageUrl || p.status === "APPROVED").length;
    const panelsWithAudio = panels.filter((p) => p.audioUrl).length;
    const panelsWithVideo = panels.filter((p) => p.videoUrl).length;
    const progress = panels.length > 0 ? (generatedCount / panels.length) * 100 : 0;


    // Check for unsaved changes
    const hasUnsavedChanges = useCallback((panelId: string) => {
        const panel = panels.find((p) => p.id === panelId);
        const original = originalPanels.find((p) => p.id === panelId);
        if (!panel || !original) return false;
        return (
            panel.action !== original.action ||
            panel.emotion !== original.emotion ||
            panel.cameraType !== original.cameraType ||
            panel.dialogue !== original.dialogue
        );
    }, [panels, originalPanels]);

    // Handlers
    function handlePanelChange(field: string, value: string) {
        if (!selectedPanel) return;
        setPanels((prev) => prev.map((p) => (p.id === selectedPanel.id ? { ...p, [field]: value } : p)));
    }

    async function handleSavePanel() {
        if (!selectedPanel) return;
        setSavingPanel(selectedPanel.id);
        try {
            const res = await fetch(`/api/projects/${projectId}/panels/${selectedPanel.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: selectedPanel.action,
                    emotion: selectedPanel.emotion,
                    cameraType: selectedPanel.cameraType,
                    dialogue: selectedPanel.dialogue,
                }),
            });
            if (!res.ok) throw new Error("保存失败");
            setOriginalPanels((prev) => prev.map((p) => (p.id === selectedPanel.id ? { ...selectedPanel } : p)));
            toastRef.current.success("分镜已保存");
        } catch {
            toastRef.current.error("保存分镜失败");
        } finally {
            setSavingPanel(null);
        }
    }

    // Removed unused function: handleStartGeneration

    async function handleRegeneratePanel() {
        if (!selectedPanel) return;
        if (singlePanelPollRef.current) clearInterval(singlePanelPollRef.current);

        setRegeneratingPanel(selectedPanel.id);
        try {
            const res = await fetch(`/api/projects/${projectId}/panels/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId: selectedPanel.id }),
            });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                const errorMessage = errorData.error || errorData.message || `HTTP ${res.status}: ${res.statusText}`;
                throw new Error(errorMessage);
            }
            toastRef.current.success("开始重新生成该分镜...");

            singlePanelPollRef.current = setInterval(async () => {
                try {
                    const projectRes = await fetch(`/api/projects/${projectId}`);
                    if (projectRes.ok) {
                        const projectData = await projectRes.json();
                        const updatedPanel = projectData.panels?.find((p: Panel) => p.id === selectedPanel.id);
                        if (updatedPanel?.imageUrl) {
                            setProject(projectData);
                            setPanels(projectData.panels || []);
                            setOriginalPanels(JSON.parse(JSON.stringify(projectData.panels || [])));
                            if (singlePanelPollRef.current) clearInterval(singlePanelPollRef.current);
                            setRegeneratingPanel(null);
                            toastRef.current.success("分镜重新生成完成");
                        }
                    }
                } catch (err) {
                    console.error("Failed to poll panel:", err);
                }
            }, 2000);

            setTimeout(() => {
                if (singlePanelPollRef.current) clearInterval(singlePanelPollRef.current);
                setRegeneratingPanel(null);
            }, 60000);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "重新生成失败";
            toastRef.current.error(`重新生成失败: ${errorMessage}`);
            setRegeneratingPanel(null);
        }
    }

    async function handleApprovePanel() {
        if (!selectedPanel) return;

        setApprovingPanel(selectedPanel.id);
        try {
            const res = await fetch(`/api/projects/${projectId}/panels/${selectedPanel.id}/approve`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                const errorMessage = errorData.error || errorData.message || `HTTP ${res.status}: ${res.statusText}`;
                throw new Error(errorMessage);
            }

            await res.json(); // Response data not used, just need to wait for completion

            // Refresh project data to get updated panel and project status
            const projectRes = await fetch(`/api/projects/${projectId}`);
            if (projectRes.ok) {
                const projectData = await projectRes.json();
                setProject(projectData);
                setPanels(projectData.panels || []);
                setOriginalPanels(JSON.parse(JSON.stringify(projectData.panels || [])));
            }

            toastRef.current.success("分镜已手动批准通过");
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "批准失败";
            toastRef.current.error(`批准失败: ${errorMessage}`);
        } finally {
            setApprovingPanel(null);
        }
    }

    async function handleGenerateAudio() {
        if (!selectedPanel) return;
        setGeneratingAudioPanel(selectedPanel.id);
        try {
            toastRef.current.info("开始生成配音...");
            const res = await fetch(`/api/projects/${projectId}/audio/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId: selectedPanel.id }),
            });
            if (!res.ok) throw new Error("生成配音失败");
            const data = await res.json();
            setPanels((prev) => prev.map((p) => (p.id === selectedPanel.id ? { ...p, audioUrl: data.audioUrl } : p)));
            toastRef.current.success("配音生成成功");
        } catch {
            toastRef.current.error("配音生成过程中出现错误");
        } finally {
            setGeneratingAudioPanel(null);
        }
    }

    async function handleGenerateVideo(model: string = 'local-ffmpeg') {
        if (!selectedPanel) return;
        setGeneratingVideoPanel(selectedPanel.id);
        try {
            const modelLabel = model.includes('volcengine') ? 'AI视频' : '动效视频';
            toastRef.current.info(`开始生成${modelLabel}...`);

            // Use new shots/generate API
            const res = await fetch(`/api/projects/${projectId}/shots/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    panelId: selectedPanel.id,
                    model,
                    skipInference: model === 'local-ffmpeg', // Skip AI inference for local ffmpeg
                }),
            });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || "生成视频失败");
            }
            const data = await res.json();

            // Handle async (Volcengine) vs sync (local-ffmpeg) results
            if (data.summary?.async) {
                // Async: show task ID and start polling
                const result = data.results?.[0];
                if (result?.taskId) {
                    toastRef.current.info(`AI视频生成任务已提交 (${result.taskId.substring(0, 15)}...)`);
                    // Trigger task list refresh
                    setTaskLastUpdate(Date.now());
                } else if (result?.success === false) {
                    throw new Error(result.error || "AI视频生成失败");
                }
            } else {
                // Sync: update video URL immediately
                const result = data.results?.[0];
                if (result?.videoUrl) {
                    setPanels((prev) => prev.map((p) => (p.id === selectedPanel.id ? { ...p, videoUrl: result.videoUrl, videoModel: model } : p)));
                    toastRef.current.success(`${modelLabel}生成成功`);
                    // Trigger task list refresh to show the new sync task record
                    setTaskLastUpdate(Date.now());
                } else if (result?.success === false) {
                    throw new Error(result.error || "视频生成失败");
                }
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "视频生成过程中出现错误";
            toastRef.current.error(errorMessage);
        } finally {
            setGeneratingVideoPanel(null);
        }
    }

    async function handleVideoConfigChange(field: string, value: string | number) {
        if (!selectedPanel) return;

        // Handle bgmMood specially - update soundDesignSpec instead of deprecated field
        if (field === "bgmMood") {
            const currentSpec = parseSoundDesignSpec(selectedPanel.soundDesignSpec) || {};
            const mood = value as string;
            const updatedSpec: SoundDesignSpec = {
                ...currentSpec,
                bgm: {
                    ...currentSpec.bgm,
                    mood,
                    bpmRange: currentSpec.bgm?.bpmRange || getBPMRangeForMood(mood),
                    entryPoint: currentSpec.bgm?.entryPoint ?? 0,
                    climaxPoint: currentSpec.bgm?.climaxPoint ?? (selectedPanel.videoDuration || 5) * 0.6,
                    fadeIn: currentSpec.bgm?.fadeIn ?? true,
                    fadeOut: currentSpec.bgm?.fadeOut ?? false,
                },
            };
            const serialized = serializeSoundDesignSpec(updatedSpec);

            // Update local state
            setVideoConfigs((prev) => {
                const newConfigs = new Map(prev);
                const current = newConfigs.get(selectedPanel.id) || {
                    duration: 5,
                    cameraMotion: "static",
                    transitionType: "cut",
                    bgmMood: getBgmMoodFromPanel(selectedPanel) || "calm",
                };
                newConfigs.set(selectedPanel.id, { ...current, bgmMood: value as string });
                return newConfigs;
            });

            // Save to database
            try {
                const res = await fetch(`/api/projects/${projectId}/panels/${selectedPanel.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ soundDesignSpec: serialized }),
                });
                if (!res.ok) {
                    throw new Error("Failed to save sound design");
                }
                // Refresh panel data
                const panelRes = await fetch(`/api/projects/${projectId}/panels/${selectedPanel.id}`);
                if (panelRes.ok) {
                    const updatedPanel = await panelRes.json();
                    setPanels((prev) => prev.map((p) => (p.id === selectedPanel.id ? updatedPanel : p)));
                }
            } catch (error) {
                console.error("Failed to save BGM mood:", error);
                toastRef.current.error("保存失败");
            }
            return;
        }

        // Update local state immediately for responsive UI
        setVideoConfigs((prev) => {
            const newConfigs = new Map(prev);
            const current = newConfigs.get(selectedPanel.id) || {
                duration: 5,
                cameraMotion: "static",
                transitionType: "cut",
                bgmMood: getBgmMoodFromPanel(selectedPanel) || "calm", // Get from soundDesignSpec
            };
            newConfigs.set(selectedPanel.id, { ...current, [field]: value });
            return newConfigs;
        });

        // Save to database
        try {
            const fieldName = field === "duration" ? "videoDuration" : field;
            const res = await fetch(`/api/projects/${projectId}/panels/${selectedPanel.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ [fieldName]: value }),
            });
            if (!res.ok) {
                // Revert on error
                setVideoConfigs((prev) => {
                    const newConfigs = new Map(prev);
                    const current = newConfigs.get(selectedPanel.id);
                    if (current) {
                        // Revert to previous value - we'd need to track previous value for this
                        // For now, just log the error
                        console.error("Failed to save video config");
                    }
                    return newConfigs;
                });
            }
        } catch (error) {
            console.error("Failed to save video config:", error);
        }
    }

    async function handleSmartVideoAdjust() {
        if (panels.length === 0) {
            toastRef.current.warning("没有可分析的分镜");
            return;
        }

        setIsAnalyzingVideo(true);
        try {
            const res = await fetch(`/api/projects/${projectId}/video/analyze`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || "分析失败");
            }

            const data = await res.json();
            setVideoConfigsResult(data.configs || []);
            setShowVideoConfigDialog(true);
            toastRef.current.success(`已分析 ${data.configs?.length || 0} 个分镜的视频参数`);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "分析失败";
            toastRef.current.error(`智能调整失败: ${errorMessage}`);
        } finally {
            setIsAnalyzingVideo(false);
        }
    }

    async function handleApplyVideoConfigs(selectedPanelIds: Set<string>) {
        if (selectedPanelIds.size === 0) {
            toastRef.current.warning("请至少选择一个分镜");
            return;
        }

        setIsApplyingVideoConfigs(true);
        try {
            // Filter configs to only selected panels
            const configsToApply = videoConfigsResult.filter(c => selectedPanelIds.has(c.panelId));

            const res = await fetch(`/api/projects/${projectId}/video/analyze`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ configs: configsToApply }),
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || "应用失败");
            }

            // Refresh project data
            const projectRes = await fetch(`/api/projects/${projectId}`);
            if (projectRes.ok) {
                const projectData = await projectRes.json();
                setProject(projectData);
                setPanels(projectData.panels || []);
                setOriginalPanels(JSON.parse(JSON.stringify(projectData.panels || [])));

                // Update video configs
                const configs = new Map<string, VideoConfig>();
                projectData.panels.forEach((p: Panel) => {
                    // Use helper function to get BGM mood (prefers soundDesignSpec over deprecated bgmMood)
                    const bgmMood = getBgmMoodFromPanel(p) || "calm";
                    configs.set(p.id, {
                        duration: p.videoDuration || 5,
                        cameraMotion: p.cameraMotion || "static",
                        transitionType: p.transitionType || "cut",
                        bgmMood,
                    });
                });
                setVideoConfigs(configs);
            }

            setShowVideoConfigDialog(false);
            toastRef.current.success(`已应用 ${configsToApply.length} 个分镜的视频参数和声音设计`);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "应用失败";
            toastRef.current.error(`应用失败: ${errorMessage}`);
        } finally {
            setIsApplyingVideoConfigs(false);
        }
    }

    async function handleAspectRatioChange(newAspectRatio: AspectRatioValue) {
        if (!project) return;
        try {
            const res = await fetch(`/api/projects/${projectId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ aspectRatio: newAspectRatio }),
            });
            if (!res.ok) throw new Error("更新失败");
            const updatedProject = await res.json();
            setProject(updatedProject);
            toastRef.current.success("长宽比已更新");
        } catch {
            toastRef.current.error("更新长宽比失败");
        }
    }

    async function handleReorderPanels(newOrder: Panel[]) {
        try {
            const panelOrders = newOrder.map((panel, index) => ({
                panelId: panel.id,
                order: index,
            }));

            const res = await fetch(`/api/projects/${projectId}/panels/reorder`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelOrders }),
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || errorData.message || "重新排序失败");
            }

            // Update local state
            setPanels(newOrder);
            setOriginalPanels(JSON.parse(JSON.stringify(newOrder)));

            // Adjust selected index if needed
            const selectedPanelId = selectedPanel?.id;
            if (selectedPanelId) {
                const newIndex = newOrder.findIndex((p) => p.id === selectedPanelId);
                if (newIndex >= 0) {
                    setSelectedPanelIndex(newIndex);
                }
            }

            toastRef.current.success("分镜顺序已更新");
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "重新排序失败";
            toastRef.current.error(`重新排序失败: ${errorMessage}`);
            // Refresh to get correct order
            const projectRes = await fetch(`/api/projects/${projectId}`);
            if (projectRes.ok) {
                const projectData = await projectRes.json();
                setPanels(projectData.panels || []);
            }
        }
    }

    async function handleDeletePanel() {
        if (!selectedPanel) return;
        setDeletingPanel(selectedPanel.id);
        try {
            const res = await fetch(`/api/projects/${projectId}/panels/${selectedPanel.id}`, {
                method: "DELETE",
            });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || errorData.message || "删除失败");
            }
            toastRef.current.success("分镜已删除");

            // Refresh project data
            const projectRes = await fetch(`/api/projects/${projectId}`);
            if (projectRes.ok) {
                const projectData = await projectRes.json();
                setProject(projectData);
                const updatedPanels = projectData.panels || [];
                setPanels(updatedPanels);
                setOriginalPanels(JSON.parse(JSON.stringify(updatedPanels)));

                // Adjust selected index if needed
                if (selectedPanelIndex >= updatedPanels.length) {
                    setSelectedPanelIndex(Math.max(0, updatedPanels.length - 1));
                }
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "删除失败";
            toastRef.current.error(`删除分镜失败: ${errorMessage}`);
        } finally {
            setDeletingPanel(null);
        }
    }

    // Removed unused function: handleBatchGenerateAudioVideo
    // Removed unused function: handleStitchFullMovie (was only called by handleBatchGenerateAudioVideo)

    async function handleExport(format: string, options?: { version?: string; width?: number; height?: number }) {
        if (panels.length === 0) {
            toastRef.current.error("没有可导出的分镜");
            return;
        }

        try {
            const res = await fetch(`/api/projects/${projectId}/export`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    format,
                    version: options?.version || "clean",
                    width: options?.width || 1920,
                    height: options?.height || 1080,
                }),
            });

            if (!res.ok) {
                const errorData = await res.json();
                toastRef.current.error(`导出失败: ${errorData.error || "未知错误"}`);
                return;
            }

            const result = await res.json();
            if (result.exportUrl) {
                if (format === "webtoon") {
                    window.open(result.exportUrl, "_blank");
                    toastRef.current.success("已在新窗口打开预览");
                } else {
                    window.location.href = result.exportUrl;
                    setTimeout(() => toastRef.current.success("下载已开始"), 500);
                }
            }
        } catch {
            toastRef.current.error("导出过程中出现错误");
        }
    }



    // Loading state
    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    // Derived state
    const rejectedPanels = panels.filter((p) => p.status === "REJECTED");
    const hasRejectedPanels = rejectedPanels.length > 0;

    // Retry all rejected panels
    async function handleRetryRejectedPanels() {
        if (rejectedPanels.length === 0) return;
        setIsGenerating(true);
        try {
            // Generate all rejected panels
            for (const panel of rejectedPanels) {
                const res = await fetch(`/api/projects/${projectId}/panels/generate`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ panelId: panel.id }),
                });
                if (!res.ok) {
                    const errorData = await res.json().catch(() => ({}));
                    console.error(`Failed to retry panel ${panel.id}:`, errorData);
                }
            }
            toastRef.current.success(`已开始重试 ${rejectedPanels.length} 个失败的分镜`);
            // Refresh project data
            const projectRes = await fetch(`/api/projects/${projectId}`);
            if (projectRes.ok) {
                const projectData = await projectRes.json();
                setProject(projectData);
                setPanels(projectData.panels || []);
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "重试失败";
            toastRef.current.error(`重试失败分镜时出错: ${errorMessage}`);
        } finally {
            setIsGenerating(false);
        }
    }

    // Unified generation handler
    async function handleBatchGenerate(type: 'image' | 'audio' | 'video', mode: 'fill' | 'force') {
        // Determine target panels based on type and mode
        let targetPanels: Panel[] = [];

        // Base scope: All panels or Selected panels (if in batch mode and has selection)
        const scope = (isBatchMode && selectedPanelIds.size > 0)
            ? panels.filter(p => selectedPanelIds.has(p.id))
            : panels;

        switch (type) {
            case 'image':
                if (mode === 'fill') {
                    // Fill: No image OR rejected/failed
                    targetPanels = scope.filter(p => !p.imageUrl || p.status === 'REJECTED' || p.status === 'FAILED');
                } else {
                    // Force: All selected
                    targetPanels = scope;
                }
                break;
            case 'audio':
                // Audio requires text and image
                const audioCandidates = scope.filter(p => p.imageUrl && isSpeakableText(p.dialogue || p.narration));
                if (mode === 'fill') {
                    targetPanels = audioCandidates.filter(p => !p.audioUrl);
                } else {
                    targetPanels = audioCandidates;
                }
                break;
            case 'video':
                // Video requires image
                const videoCandidates = scope.filter(p => p.imageUrl);
                if (mode === 'fill') {
                    targetPanels = videoCandidates.filter(p => !p.videoUrl);
                } else {
                    targetPanels = videoCandidates;
                }
                break;
        }

        if (targetPanels.length === 0) {
            const typeNames = { image: "图片", audio: "音频", video: "视频" };
            const actionName = mode === 'fill' ? "生成" : "重新生成";
            toastRef.current.warning(`没有可${actionName}${typeNames[type]}的分镜`);
            return;
        }

        // Set state
        if (type === 'image') {
            setIsGenerating(true);
        } else {
            setIsBatchOperating(true);
            setBatchProgress({ current: 0, total: targetPanels.length, type: type === 'audio' ? "音频" : "视频", currentPanelOrder: 0 });
        }

        const typeNames = { image: "图片", audio: "音频", video: "视频" };
        toastRef.current.info(`开始${mode === 'fill' ? "" : "重新"}生成 ${targetPanels.length} 个分镜${typeNames[type]}...`);

        // Process loop
        let successCount = 0;
        for (let i = 0; i < targetPanels.length; i++) {
            const panel = targetPanels[i];

            if (type !== 'image') {
                setBatchProgress({
                    current: i + 1,
                    total: targetPanels.length,
                    type: type === 'audio' ? "音频" : "视频",
                    currentPanelOrder: panel.order + 1
                });
            } else {
                // For images, we track calling the API, but actual completion is tracked via polling
                setCurrentGeneratingPanelOrder(panel.order + 1);
            }

            try {
                let res;
                if (type === 'image') {
                    res = await fetch(`/api/projects/${projectId}/panels/generate`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ panelId: panel.id }),
                    });
                } else if (type === 'audio') {
                    res = await fetch(`/api/projects/${projectId}/audio/generate`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ panelId: panel.id }),
                    });
                } else { // video
                    const config = videoConfigs.get(panel.id);
                    res = await fetch(`/api/projects/${projectId}/video/generate`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ panelId: panel.id, duration: config?.duration || 5 }),
                    });
                }

                if (res.ok) {
                    // For audio/video, we get immediate result. For image, it's async (polling handles status update)
                    if (type !== 'image') {
                        const data = await res.json();
                        setPanels((prev) => prev.map((p) => {
                            if (p.id !== panel.id) return p;
                            if (type === 'audio') return { ...p, audioUrl: data.audioUrl };
                            if (type === 'video') return { ...p, videoUrl: data.videoUrl };
                            return p;
                        }));
                        successCount++;
                    } else {
                        // Image generation initiated successfully
                        successCount++;
                    }
                } else {
                    console.error(`Failed to generate ${type} for panel ${panel.id}`);
                }
            } catch (error) {
                console.error(`Failed to generate ${type} for panel ${panel.id}:`, error);
            }
        }

        // Cleanup
        if (type !== 'image') {
            setIsBatchOperating(false);
            setBatchProgress({ current: 0, total: 0, type: "", currentPanelOrder: 0 });
            toastRef.current.success(`${type === 'audio' ? "音频" : "视频"}生成完成：${successCount}/${targetPanels.length} 成功`);
        } else {
            // For images, polling will handle the rest. Just show a start message.
            toastRef.current.success(`已开始生成 ${targetPanels.length} 个分镜图片`);
        }
    }

    return (
        <div className="h-screen w-full bg-background flex flex-col overflow-hidden">
            <ProjectHeader projectId={projectId} projectName={project?.name} />

            <div className="flex flex-1 overflow-hidden min-h-0">
                <main className="flex-1 flex flex-col h-full min-h-0 overflow-hidden">
                    {/* Page header */}
                    <div className="px-4 py-2 border-b bg-background/95 backdrop-blur-sm shrink-0">
                        <div className="flex items-center justify-between gap-4">
                            {/* Left: Title and stats */}
                            <div className="flex items-center gap-4">
                                <div className="flex items-center gap-2">
                                    <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                                        <ImageIcon className="h-4 w-4 text-primary" />
                                    </div>
                                    <div>
                                        <h1 className="text-lg font-semibold">创作工坊</h1>
                                    </div>
                                </div>

                                {/* Comic Mode Badge */}
                                {project && (
                                    <ComicModeBadge mode={project.comicMode} size="sm" />
                                )}

                                {panels.length > 0 && (
                                    <div className="flex items-center gap-2">
                                        <Badge variant="secondary" className="gap-1 h-6">
                                            {generatedCount}/{panels.length} 图
                                        </Badge>
                                        <Badge variant="secondary" className="gap-1 h-6">
                                            <Music className="h-3 w-3" />
                                            {panelsWithAudio}
                                        </Badge>
                                        <Badge variant="secondary" className="gap-1 h-6">
                                            <Video className="h-3 w-3" />
                                            {panelsWithVideo}
                                        </Badge>
                                    </div>
                                )}
                            </div>

                            {/* Right: Controls */}
                            <div className="flex items-center gap-2">
                                {/* Aspect ratio - project level setting */}
                                <select
                                    value={project?.aspectRatio || "16:9"}
                                    onChange={(e) => handleAspectRatioChange(e.target.value as AspectRatioValue)}
                                    className="h-8 text-xs bg-background border border-input rounded-md px-2 focus:ring-1 focus:ring-primary"
                                    disabled={isGenerating}
                                    title="项目长宽比设置（所有分镜统一使用）"
                                >
                                    {ASPECT_RATIOS.map((ratio) => (
                                        <option key={ratio.value} value={ratio.value}>
                                            {ratio.label.split(" ")[0]}
                                        </option>
                                    ))}
                                </select>

                                {/* Retry rejected panels button */}
                                {hasRejectedPanels && (
                                    <Button
                                        onClick={handleRetryRejectedPanels}
                                        disabled={isGenerating}
                                        size="sm"
                                        variant="outline"
                                        className="gap-1.5 h-8 text-orange-600 border-orange-300 hover:bg-orange-50"
                                        title={`重试 ${rejectedPanels.length} 个失败的分镜`}
                                    >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                        重试失败 ({rejectedPanels.length})
                                    </Button>
                                )}

                                {/* Batch mode toggle */}
                                {panels.length > 0 && (
                                    <Button
                                        onClick={() => {
                                            if (!isBatchMode) {
                                                // Entering batch mode - select all by default
                                                setIsBatchMode(true);
                                                setSelectedPanelIds(new Set(panels.map(p => p.id)));
                                            } else {
                                                // Exiting batch mode
                                                setIsBatchMode(false);
                                                setSelectedPanelIds(new Set());
                                            }
                                        }}
                                        variant={isBatchMode ? "default" : "outline"}
                                        size="sm"
                                        className="gap-1.5 h-8"
                                        title={isBatchMode ? "退出批量模式" : "进入批量模式"}
                                    >
                                        {isBatchMode ? (
                                            <>
                                                <CheckSquare className="h-3.5 w-3.5" />
                                                批量模式 ({selectedPanelIds.size}/{panels.length})
                                            </>
                                        ) : (
                                            <>
                                                <Square className="h-3.5 w-3.5" />
                                                批量模式
                                            </>
                                        )}
                                    </Button>
                                )}

                                {/* Batch mode: Select All / Deselect All */}
                                {isBatchMode && (
                                    <Button
                                        onClick={() => {
                                            if (selectedPanelIds.size === panels.length) {
                                                setSelectedPanelIds(new Set());
                                            } else {
                                                setSelectedPanelIds(new Set(panels.map(p => p.id)));
                                            }
                                        }}
                                        variant="outline"
                                        size="sm"
                                        className="gap-1.5 h-8"
                                        title={selectedPanelIds.size === panels.length ? "取消全选" : "全选"}
                                    >
                                        {selectedPanelIds.size === panels.length ? "取消全选" : "全选"}
                                    </Button>
                                )}

                                {/* Action buttons - behavior depends on batch mode */}
                                {panels.length > 0 && (
                                    <>
                                        {/* Generate Images (Fill) */}
                                        <Button
                                            onClick={() => handleBatchGenerate('image', 'fill')}
                                            disabled={isGenerating || (isBatchMode && selectedPanelIds.size === 0)}
                                            size="sm"
                                            className="gap-1.5 h-8"
                                            title={isBatchMode ? `为 ${selectedPanelIds.size} 个分镜生成图片 (跳过已有)` : "为所有分镜生成图片 (跳过已有)"}
                                        >
                                            {isGenerating ? (
                                                <>
                                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                    {currentGeneratingPanelOrder ? `生成中 #${currentGeneratingPanelOrder}` : "生成中..."}
                                                </>
                                            ) : (
                                                <>
                                                    <ImageIcon className="h-3.5 w-3.5" />
                                                    生成图片{isBatchMode && selectedPanelIds.size < panels.length ? ` (${selectedPanelIds.size})` : ""}
                                                </>
                                            )}
                                        </Button>

                                        {/* Smart Video Config */}
                                        <Button
                                            onClick={handleSmartVideoAdjust}
                                            disabled={isAnalyzingVideo || (isBatchMode && selectedPanelIds.size === 0)}
                                            variant="outline"
                                            size="sm"
                                            className="gap-1.5 h-8"
                                            title="AI智能调整视频参数"
                                        >
                                            <span className="flex items-center">
                                                {isAnalyzingVideo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                                            </span>
                                            智能调参
                                        </Button>

                                        {/* Generate Audio (Fill) */}
                                        <Button
                                            onClick={() => handleBatchGenerate('audio', 'fill')}
                                            disabled={isGenerating || isBatchOperating || (isBatchMode && selectedPanelIds.size === 0)}
                                            variant="outline"
                                            size="sm"
                                            className="gap-1.5 h-8"
                                            title={isBatchMode ? "批量生成音频 (跳过已有)" : "为所有分镜生成音频 (跳过已有)"}
                                        >
                                            {isBatchOperating && batchProgress.type === "音频" ? (
                                                <>
                                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                    生成音频 {batchProgress.current}/{batchProgress.total}
                                                </>
                                            ) : (
                                                <>
                                                    <Music className="h-3.5 w-3.5" />
                                                    生成音频
                                                </>
                                            )}
                                        </Button>

                                        {/* Generate Video (Fill) */}
                                        <Button
                                            onClick={() => handleBatchGenerate('video', 'fill')}
                                            disabled={isGenerating || isBatchOperating || (isBatchMode && selectedPanelIds.size === 0)}
                                            variant="outline"
                                            size="sm"
                                            className="gap-1.5 h-8"
                                            title={isBatchMode ? "批量生成视频 (跳过已有)" : "为所有分镜生成视频 (跳过已有)"}
                                        >
                                            {isBatchOperating && batchProgress.type === "视频" ? (
                                                <>
                                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                    生成视频 {batchProgress.current}/{batchProgress.total}
                                                </>
                                            ) : (
                                                <>
                                                    <Video className="h-3.5 w-3.5" />
                                                    生成视频
                                                </>
                                            )}
                                        </Button>

                                        {/* These only show in batch mode */}
                                        {isBatchMode && selectedPanelIds.size > 0 && (
                                            <>
                                                {/* Regenerate Buttons (Force Mode) */}
                                                <Button
                                                    onClick={() => handleBatchGenerate('image', 'force')}
                                                    disabled={isGenerating}
                                                    variant="outline"
                                                    size="sm"
                                                    className="gap-1.5 h-8"
                                                    title={`重新生成 ${selectedPanelIds.size} 个分镜图片`}
                                                >
                                                    <RotateCcw className="h-3.5 w-3.5" />
                                                    重绘 ({selectedPanelIds.size})
                                                </Button>

                                                <Button
                                                    onClick={() => handleBatchGenerate('audio', 'force')}
                                                    disabled={isGenerating || isBatchOperating}
                                                    variant="outline"
                                                    size="sm"
                                                    className="gap-1.5 h-8"
                                                    title={`重新生成 ${selectedPanelIds.size} 个分镜音频`}
                                                >
                                                    <RotateCcw className="h-3.5 w-3.5" />
                                                    重配音 ({selectedPanelIds.size})
                                                </Button>

                                                <Button
                                                    onClick={() => handleBatchGenerate('video', 'force')}
                                                    disabled={isGenerating || isBatchOperating}
                                                    variant="outline"
                                                    size="sm"
                                                    className="gap-1.5 h-8"
                                                    title={`重新生成 ${selectedPanelIds.size} 个分镜视频`}
                                                >
                                                    <RotateCcw className="h-3.5 w-3.5" />
                                                    重制作 ({selectedPanelIds.size})
                                                </Button>
                                                {/* Delete */}
                                                <Button
                                                    onClick={async () => {
                                                        if (!confirm(`确定要删除 ${selectedPanelIds.size} 个分镜吗？此操作无法撤销。`)) return;
                                                        for (const panelId of selectedPanelIds) {
                                                            try {
                                                                await fetch(`/api/projects/${projectId}/panels/${panelId}`, {
                                                                    method: "DELETE",
                                                                });
                                                            } catch (error) {
                                                                console.error(`Failed to delete panel ${panelId}:`, error);
                                                            }
                                                        }
                                                        toastRef.current.success(`已删除 ${selectedPanelIds.size} 个分镜`);
                                                        setSelectedPanelIds(new Set());
                                                        const projectRes = await fetch(`/api/projects/${projectId}`);
                                                        if (projectRes.ok) {
                                                            const projectData = await projectRes.json();
                                                            setProject(projectData);
                                                            const updatedPanels = projectData.panels || [];
                                                            setPanels(updatedPanels);
                                                            setOriginalPanels(JSON.parse(JSON.stringify(updatedPanels)));
                                                        }
                                                    }}
                                                    disabled={isGenerating}
                                                    variant="outline"
                                                    size="sm"
                                                    className="gap-1.5 h-8 text-red-600 border-red-300 hover:bg-red-50"
                                                    title={`删除 ${selectedPanelIds.size} 个分镜`}
                                                >
                                                    <TrashIcon className="h-3.5 w-3.5" />
                                                    删除 ({selectedPanelIds.size})
                                                </Button>
                                            </>
                                        )}
                                    </>
                                )}

                            </div>
                        </div>

                        {/* Progress bar during generation or batch operation */}
                        {(isGenerating || isBatchOperating) && (
                            <div className="flex items-center gap-3 mt-2">
                                <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden relative">
                                    <div
                                        className="h-full bg-primary transition-all duration-300 rounded-full"
                                        style={{ width: `${isBatchOperating ? (batchProgress.total > 0 ? (batchProgress.current / batchProgress.total) * 100 : 0) : progress}%` }}
                                    />
                                </div>
                                <span className="text-xs font-medium min-w-[120px] text-right">
                                    {isBatchOperating
                                        ? `${batchProgress.type} ${batchProgress.current}/${batchProgress.total} (#${batchProgress.currentPanelOrder})`
                                        : `${Math.round(progress)}%`
                                    }
                                </span>
                            </div>
                        )}
                    </div>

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
                                <Link href={`/projects/${projectId}/story`}>
                                    <Button>前往故事工坊</Button>
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <div className="flex-1 flex overflow-hidden min-h-0">
                            {/* Left: Preview + Timeline */}
                            <div className="flex-1 flex flex-col min-w-0 bg-muted/5 min-h-0">




                                {/* Main preview */}
                                <div className="flex-1 relative flex items-center justify-center p-0 overflow-hidden min-h-0">
                                    {selectedPanel && (
                                        <div className="relative w-full h-full flex items-center justify-center">
                                            {selectedPanel.imageUrl ? (
                                                <div className="relative h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-[90%] max-h-[90%] min-h-[200px]">
                                                    {/* Video Player Overlay */}
                                                    {isVideoPlaying && selectedPanel.videoUrl ? (
                                                        <div className="absolute inset-0 z-20 bg-black flex items-center justify-center rounded-lg overflow-hidden">
                                                            <video
                                                                src={selectedPanel.videoUrl}
                                                                className="w-full h-full object-contain"
                                                                controls
                                                                autoPlay
                                                                onEnded={() => setIsVideoPlaying(false)}
                                                            />
                                                            <button
                                                                className="absolute top-4 right-4 p-2 bg-black/50 text-white rounded-full hover:bg-black/70 backdrop-blur-sm transition-colors"
                                                                onClick={() => setIsVideoPlaying(false)}
                                                            >
                                                                <XCircle className="h-6 w-6" />
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <>
                                                            <Image
                                                                src={selectedPanel.cleanImageUrl || selectedPanel.imageUrl}
                                                                alt={`Panel ${selectedPanelIndex + 1}`}
                                                                fill
                                                                className="object-contain"
                                                                sizes="(max-width: 768px) 100vw, 60vw"
                                                                priority
                                                            />
                                                            {/* Panel info overlay */}
                                                            <div className="absolute top-2 left-2 flex gap-2">
                                                                <Badge variant="secondary" className="backdrop-blur-md bg-background/50 border-white/20">
                                                                    #{selectedPanelIndex + 1}
                                                                </Badge>
                                                                {selectedPanel.audioUrl && (
                                                                    <Badge variant="secondary" className="backdrop-blur-md bg-purple-500/20 text-purple-200 border-purple-500/30 gap-1">
                                                                        <Music className="h-3 w-3" />
                                                                    </Badge>
                                                                )}
                                                                {selectedPanel.videoUrl && (
                                                                    <Badge variant="secondary" className="backdrop-blur-md bg-green-500/20 text-green-200 border-green-500/30 gap-1">
                                                                        <Video className="h-3 w-3" />
                                                                    </Badge>
                                                                )}
                                                            </div>

                                                            {/* Regenerating overlay */}
                                                            {regeneratingPanel === selectedPanel.id && (
                                                                <div className="absolute inset-0 bg-background/50 backdrop-blur-sm flex items-center justify-center">
                                                                    <div className="flex flex-col items-center gap-2">
                                                                        <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </>
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="h-[400px] aspect-[3/4] rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-3 bg-muted/20">
                                                    {regeneratingPanel === selectedPanel.id || isGenerating ? (
                                                        <>
                                                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                                            <p className="text-sm text-muted-foreground animate-pulse">正在生成画面...</p>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <LayoutGrid className="h-10 w-10 text-muted-foreground/30" />
                                                            <p className="text-sm text-muted-foreground">待生成</p>
                                                        </>
                                                    )}
                                                </div>
                                            )}

                                            {/* Navigation arrows */}
                                            {panels.length > 1 && (
                                                <>
                                                    <button
                                                        onClick={() => setSelectedPanelIndex(Math.max(0, selectedPanelIndex - 1))}
                                                        disabled={selectedPanelIndex === 0}
                                                        className="absolute left-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-background/10 backdrop-blur-md hover:bg-background/20 border border-white/10 text-foreground flex items-center justify-center disabled:opacity-0 transition-all hover:scale-105 active:scale-95 z-10"
                                                    >
                                                        <ChevronLeft className="h-6 w-6" />
                                                    </button>
                                                    <button
                                                        onClick={() => setSelectedPanelIndex(Math.min(panels.length - 1, selectedPanelIndex + 1))}
                                                        disabled={selectedPanelIndex === panels.length - 1}
                                                        className="absolute right-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-background/10 backdrop-blur-md hover:bg-background/20 border border-white/10 text-foreground flex items-center justify-center disabled:opacity-0 transition-all hover:scale-105 active:scale-95 z-10"
                                                    >
                                                        <ChevronRight className="h-6 w-6" />
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    )}

                                    {/* Floating Media Toolbar - Centralized Controls */}
                                    {selectedPanel && selectedPanel.imageUrl && (
                                        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 p-1.5 rounded-full bg-black/80 backdrop-blur-md border border-white/10 shadow-2xl z-20 animate-in slide-in-from-bottom-4 fade-in duration-300">
                                            {/* Audio Control */}
                                            {selectedPanel.audioUrl ? (
                                                <div className="flex items-center">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 rounded-full text-white hover:bg-white/20 hover:text-white"
                                                        onClick={() => {
                                                            const audio = new Audio(selectedPanel.audioUrl!);
                                                            audio.play();
                                                            toastRef.current.info("播放配音");
                                                        }}
                                                        title="播放配音"
                                                    >
                                                        <Play className="h-4 w-4 fill-current" />
                                                    </Button>
                                                    <div className="h-4 w-[1px] bg-white/20 mx-1" />
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 rounded-full text-white/70 hover:bg-white/20 hover:text-white"
                                                        onClick={() => handleGenerateAudio()}
                                                        disabled={generatingAudioPanel === selectedPanel.id}
                                                        title="重新生成配音"
                                                    >
                                                        {generatingAudioPanel === selectedPanel.id ? (
                                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                        ) : (
                                                            <RotateCcw className="h-3.5 w-3.5" />
                                                        )}
                                                    </Button>
                                                </div>
                                            ) : (
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-8 rounded-full px-3 text-white hover:bg-white/20 hover:text-white gap-1.5 font-normal"
                                                    onClick={() => handleGenerateAudio()}
                                                    disabled={generatingAudioPanel === selectedPanel.id}
                                                >
                                                    {generatingAudioPanel === selectedPanel.id ? (
                                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                    ) : (
                                                        <Music className="h-3.5 w-3.5" />
                                                    )}
                                                    生成配音
                                                </Button>
                                            )}

                                            <div className="h-4 w-[1px] bg-white/20" />

                                            {/* Video Control */}
                                            {selectedPanel.videoUrl ? (
                                                <div className="flex items-center">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 rounded-full text-white hover:bg-white/20 hover:text-white"
                                                        onClick={() => {
                                                            setIsVideoPlaying(true);
                                                        }}
                                                        title="观看视频"
                                                    >
                                                        <Play className="h-4 w-4 fill-current" />
                                                    </Button>
                                                    <div className="h-4 w-[1px] bg-white/20 mx-1" />
                                                    {/* Model Selector for Regenerate */}
                                                    <select
                                                        className="bg-transparent text-[10px] text-white/70 border-none outline-none focus:ring-0 cursor-pointer max-w-[60px] appearance-none text-right mr-1"
                                                        value={selectedGenerationModel}
                                                        onChange={(e) => setSelectedGenerationModel(e.target.value)}
                                                        disabled={generatingVideoPanel === selectedPanel.id}
                                                    >
                                                        <option value="local-ffmpeg" className="text-black">动效</option>
                                                        <option value="volcengine-seedance-pro" className="text-black">AI</option>
                                                    </select>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 rounded-full text-white/70 hover:bg-white/20 hover:text-white"
                                                        onClick={() => handleGenerateVideo(selectedGenerationModel)}
                                                        disabled={generatingVideoPanel === selectedPanel.id}
                                                        title={`重新生成 (${selectedGenerationModel === 'volcengine-seedance-pro' ? 'AI' : '动效'})`}
                                                    >
                                                        {generatingVideoPanel === selectedPanel.id ? (
                                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                        ) : (
                                                            <RotateCcw className="h-3.5 w-3.5" />
                                                        )}
                                                    </Button>
                                                </div>
                                            ) : (
                                                <div className="flex items-center">
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-8 rounded-l-full rounded-r-none px-3 text-white hover:bg-white/20 hover:text-white gap-1.5 font-normal border-r border-white/10"
                                                        onClick={() => handleGenerateVideo(selectedGenerationModel)}
                                                        disabled={generatingVideoPanel === selectedPanel.id}
                                                        title={`生成视频 (${selectedGenerationModel === 'volcengine-seedance-pro' ? 'AI' : '动效'})`}
                                                    >
                                                        {generatingVideoPanel === selectedPanel.id ? (
                                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                        ) : (
                                                            <Video className="h-3.5 w-3.5" />
                                                        )}
                                                        生成视频
                                                    </Button>
                                                    {/* Quick Model Toggle */}
                                                    <div className="relative group">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="h-8 w-6 rounded-r-full rounded-l-none text-white/70 hover:bg-white/20 hover:text-white"
                                                        >
                                                            <ChevronRight className="h-3 w-3 rotate-90" />
                                                        </Button>
                                                        {/* Dropdown Menu */}
                                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block w-32 bg-popover rounded-md shadow-lg border border-border overflow-hidden py-1">
                                                            <button
                                                                className={cn(
                                                                    "w-full text-left px-3 py-2 text-xs hover:bg-muted transition-colors flex items-center gap-2",
                                                                    selectedGenerationModel === 'local-ffmpeg' && "bg-muted/50 font-medium"
                                                                )}
                                                                onClick={() => setSelectedGenerationModel('local-ffmpeg')}
                                                            >
                                                                <Video className="h-3 w-3 text-blue-500" />
                                                                <span>基础动效</span>
                                                                {selectedGenerationModel === 'local-ffmpeg' && <CheckSquare className="h-3 w-3 ml-auto opacity-50" />}
                                                            </button>
                                                            <button
                                                                className={cn(
                                                                    "w-full text-left px-3 py-2 text-xs hover:bg-muted transition-colors flex items-center gap-2",
                                                                    selectedGenerationModel === 'volcengine-seedance-pro' && "bg-muted/50 font-medium"
                                                                )}
                                                                onClick={() => setSelectedGenerationModel('volcengine-seedance-pro')}
                                                            >
                                                                <Sparkles className="h-3 w-3 text-purple-500" />
                                                                <span>AI 视频</span>
                                                                {selectedGenerationModel === 'volcengine-seedance-pro' && <CheckSquare className="h-3 w-3 ml-auto opacity-50" />}
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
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
                                        onToggleSelect={(panelId) => {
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
                            <div className="w-[480px] border-l bg-background flex flex-col shrink-0">
                                {selectedPanel && (
                                    <PanelDetailTabs
                                        panel={selectedPanel}
                                        comicMode={project?.comicMode}
                                        characters={project?.characters || []}
                                        onPanelChange={handlePanelChange}
                                        onSavePanel={handleSavePanel}
                                        hasUnsavedChanges={hasUnsavedChanges(selectedPanel.id)}
                                        isSaving={savingPanel === selectedPanel.id}
                                        onRegenerate={handleRegeneratePanel}
                                        isRegenerating={regeneratingPanel === selectedPanel.id}
                                        onApprove={handleApprovePanel}
                                        isApproving={approvingPanel === selectedPanel.id}
                                        videoConfig={selectedVideoConfig}
                                        onVideoConfigChange={handleVideoConfigChange}
                                        onDelete={handleDeletePanel}
                                        isDeleting={deletingPanel === selectedPanel.id}
                                        onSmartVideoAdjust={handleSmartVideoAdjust}
                                        isAnalyzingVideo={isAnalyzingVideo}
                                    />
                                )}
                            </div>
                        </div>
                    )
                    }

                    {/* Task Queue */}
                    <TaskQueuePanel
                        projectId={projectId}
                        lastUpdate={taskLastUpdate}
                        onTaskComplete={(task) => {
                            // Refetch panels when a task completes
                            if (task.panel) {
                                fetch(`/api/projects/${projectId}`)
                                    .then(res => res.json())
                                    .then(data => {
                                        if (data.panels) setPanels(data.panels);
                                    })
                                    .catch(console.error);
                            }
                        }}
                    />

                    {/* Quick export bar */}
                    {
                        panels.length > 0 && (
                            <QuickExportBar
                                panelCount={panels.length}
                                panelsWithAudio={panelsWithAudio}
                                panelsWithVideo={panelsWithVideo}
                                hasFullMovie={!!project?.fullMovieUrl}
                                fullMovieUrl={project?.fullMovieUrl}
                                comicMode={project?.comicMode}
                                onExport={handleExport}
                            />
                        )
                    }

                    {/* Smart Video Config Dialog */}
                    <SmartVideoConfigDialog
                        isOpen={showVideoConfigDialog}
                        onClose={() => setShowVideoConfigDialog(false)}
                        panels={panels}
                        configs={videoConfigsResult}
                        onApply={handleApplyVideoConfigs}
                        isApplying={isApplyingVideoConfigs}
                    />
                </main >
            </div >
        </div >
    );
}
