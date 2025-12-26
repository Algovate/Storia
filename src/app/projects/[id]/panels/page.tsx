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
    SubtitleTypeToggle
} from "@/components/project";
import type { SubtitleType } from "@/components/project";
import {
    Loader2, Wand2, Image as ImageIcon,
    Music, Video, ChevronLeft, ChevronRight, Sparkles, LayoutGrid
} from "lucide-react";

import { isSpeakableText } from "@/lib/ttsUtils";
import type { Project, Panel } from "@/types/project";
import { ASPECT_RATIOS, type AspectRatioValue } from "@/lib/constants";

interface PanelsPageProps {
    params: Promise<{ id: string }>;
}

interface VideoConfig {
    duration: number;
    cameraMotion: string;
    transitionType: string;
    bgmMood: string;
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

    // Generation state
    const [isGenerating, setIsGenerating] = useState(false);
    const [regeneratingPanel, setRegeneratingPanel] = useState<string | null>(null);

    const [selectedAspectRatio, setSelectedAspectRatio] = useState<AspectRatioValue>("1:1");

    // Media generation state
    const [generatingAudioPanel, setGeneratingAudioPanel] = useState<string | null>(null);
    const [generatingVideoPanel, setGeneratingVideoPanel] = useState<string | null>(null);
    const [isBatchGenerating, setIsBatchGenerating] = useState(false);
    const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0, type: "" });

    // Video config state
    const [videoConfigs, setVideoConfigs] = useState<Map<string, VideoConfig>>(new Map());

    // Display options
    const [subtitleType, setSubtitleType] = useState<SubtitleType>("all");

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
                    configs.set(p.id, {
                        duration: p.videoDuration || 5,
                        cameraMotion: p.cameraMotion || "static",
                        transitionType: p.transitionType || "cut",
                        bgmMood: p.bgmMood || "calm",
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

    // Poll for generation updates
    useEffect(() => {
        if (!isGenerating || !projectId) {
            if (pollingIntervalRef.current) {
                clearInterval(pollingIntervalRef.current);
                pollingIntervalRef.current = null;
            }
            return;
        }

        pollingIntervalRef.current = setInterval(async () => {
            try {
                const res = await fetch(`/api/projects/${projectId}`);
                if (res.ok) {
                    const data = await res.json();
                    const newPanels = data.panels || [];
                    const completedCount = newPanels.filter((p: Panel) => p.imageUrl || p.status === "APPROVED").length;

                    setPanels(newPanels);
                    setProject(data);
                    setOriginalPanels(JSON.parse(JSON.stringify(newPanels)));

                    if (completedCount === newPanels.length && newPanels.length > 0) {
                        setIsGenerating(false);
                        if (pollingIntervalRef.current) {
                            clearInterval(pollingIntervalRef.current);
                            pollingIntervalRef.current = null;
                        }
                        toastRef.current.success(`所有分镜生成完成！共 ${newPanels.length} 个`);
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
    }, [isGenerating, projectId]);

    // Derived state
    const selectedPanel = panels[selectedPanelIndex];
    const selectedVideoConfig = selectedPanel ? videoConfigs.get(selectedPanel.id) : undefined;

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

    async function handleStartGeneration() {
        setIsGenerating(true);
        setIsGenerating(true);
        try {
            const res = await fetch(`/api/projects/${projectId}/panels/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ generateAll: true, aspectRatio: selectedAspectRatio }),
            });
            if (!res.ok) {
                const errorData = await res.json();
                toastRef.current.error(`生成失败: ${errorData.error || "未知错误"}`);
                setIsGenerating(false);
                return;
            }
            toastRef.current.success("开始批量生成漫画...");
            const projectRes = await fetch(`/api/projects/${projectId}`);
            const projectData = await projectRes.json();
            setProject(projectData);
            setPanels(projectData.panels || []);
        } catch {
            toastRef.current.error("生成过程中出现错误");
            setIsGenerating(false);
        }
    }

    async function handleRegeneratePanel() {
        if (!selectedPanel) return;
        if (singlePanelPollRef.current) clearInterval(singlePanelPollRef.current);

        setRegeneratingPanel(selectedPanel.id);
        try {
            const res = await fetch(`/api/projects/${projectId}/panels/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId: selectedPanel.id, aspectRatio: selectedAspectRatio }),
            });
            if (!res.ok) throw new Error("生成失败");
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
        } catch {
            toastRef.current.error("重新生成失败");
            setRegeneratingPanel(null);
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

    async function handleGenerateVideo() {
        if (!selectedPanel) return;
        setGeneratingVideoPanel(selectedPanel.id);
        try {
            toastRef.current.info("开始生成动效视频...");
            const res = await fetch(`/api/projects/${projectId}/video/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId: selectedPanel.id, duration: selectedVideoConfig?.duration || 5 }),
            });
            if (!res.ok) throw new Error("生成视频失败");
            const data = await res.json();
            setPanels((prev) => prev.map((p) => (p.id === selectedPanel.id ? { ...p, videoUrl: data.videoUrl } : p)));
            toastRef.current.success("动效视频生成成功");
        } catch {
            toastRef.current.error("视频生成过程中出现错误");
        } finally {
            setGeneratingVideoPanel(null);
        }
    }

    function handleVideoConfigChange(field: string, value: string | number) {
        if (!selectedPanel) return;
        setVideoConfigs((prev) => {
            const newConfigs = new Map(prev);
            const current = newConfigs.get(selectedPanel.id) || {
                duration: 5, cameraMotion: "static", transitionType: "cut", bgmMood: "calm"
            };
            newConfigs.set(selectedPanel.id, { ...current, [field]: value });
            return newConfigs;
        });
    }

    // Batch generation
    async function handleBatchGenerateAudioVideo() {
        const eligiblePanels = panels.filter((p) => p.imageUrl && !p.videoUrl);
        if (eligiblePanels.length === 0) {
            toastRef.current.info("没有需要生成的分镜");
            return;
        }

        setIsBatchGenerating(true);

        // Step 1: Generate audio for panels without it
        const panelsNeedingAudio = eligiblePanels.filter((p) => !p.audioUrl && isSpeakableText(p.dialogue || p.narration));
        if (panelsNeedingAudio.length > 0) {
            setBatchProgress({ current: 0, total: panelsNeedingAudio.length, type: "配音" });
            for (let i = 0; i < panelsNeedingAudio.length; i++) {
                const panel = panelsNeedingAudio[i];
                setBatchProgress({ current: i + 1, total: panelsNeedingAudio.length, type: "配音" });
                try {
                    const res = await fetch(`/api/projects/${projectId}/audio/generate`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ panelId: panel.id }),
                    });
                    if (res.ok) {
                        const data = await res.json();
                        setPanels((prev) => prev.map((p) => (p.id === panel.id ? { ...p, audioUrl: data.audioUrl } : p)));
                    }
                } catch {
                    console.error(`Failed to generate audio for panel ${panel.id}`);
                }
            }
        }

        // Step 2: Generate video
        setBatchProgress({ current: 0, total: eligiblePanels.length, type: "视频" });
        let successCount = 0;
        for (let i = 0; i < eligiblePanels.length; i++) {
            const panel = eligiblePanels[i];
            setBatchProgress({ current: i + 1, total: eligiblePanels.length, type: "视频" });
            try {
                const config = videoConfigs.get(panel.id);
                const res = await fetch(`/api/projects/${projectId}/video/generate`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ panelId: panel.id, duration: config?.duration || 5 }),
                });
                if (res.ok) {
                    const data = await res.json();
                    setPanels((prev) => prev.map((p) => (p.id === panel.id ? { ...p, videoUrl: data.videoUrl } : p)));
                    successCount++;
                }
            } catch {
                console.error(`Failed to generate video for panel ${panel.id}`);
            }
        }

        setIsBatchGenerating(false);
        setBatchProgress({ current: 0, total: 0, type: "" });
        toastRef.current.success(`批量生成完成：${successCount}/${eligiblePanels.length} 成功`);

        // Auto-stitch full movie
        if (successCount > 0) {
            await handleStitchFullMovie();
        }
    }

    async function handleStitchFullMovie() {
        toastRef.current.info("正在合成完整影片...");
        try {
            const res = await fetch(`/api/projects/${projectId}/video/stitch`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
            });
            if (res.ok) {
                const data = await res.json();
                setProject((prev) => (prev ? { ...prev, fullMovieUrl: data.fullMovieUrl } : prev));
                toastRef.current.success("完整影片合成成功！");
            } else {
                const err = await res.json();
                toastRef.current.error(`合成失败: ${err.error || "未知错误"}`);
            }
        } catch {
            toastRef.current.error("完整影片合成失败");
        }
    }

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


    // Check if we have any generated content to decide on initial tab or button states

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
                                {/* Aspect ratio */}
                                <select
                                    value={selectedAspectRatio}
                                    onChange={(e) => setSelectedAspectRatio(e.target.value as AspectRatioValue)}
                                    className="h-8 text-xs bg-background border border-input rounded-md px-2 focus:ring-1 focus:ring-primary"
                                    disabled={isGenerating}
                                >
                                    {ASPECT_RATIOS.map((ratio) => (
                                        <option key={ratio.value} value={ratio.value}>
                                            {ratio.label.split(" ")[0]}
                                        </option>
                                    ))}
                                </select>

                                {/* Subtitle toggle */}
                                {project?.comicMode === "action" && (
                                    <SubtitleTypeToggle value={subtitleType} onChange={setSubtitleType} size="sm" />
                                )}

                                {/* Generation button */}
                                <Button
                                    onClick={handleStartGeneration}
                                    disabled={isGenerating || panels.length === 0}
                                    size="sm"
                                    className="gap-1.5 h-8"
                                >
                                    {isGenerating ? (
                                        <>
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            生成中...
                                        </>
                                    ) : (
                                        <>
                                            <Wand2 className="h-3.5 w-3.5" />
                                            生成全部
                                        </>
                                    )}
                                </Button>

                                {/* Batch media generation */}
                                {generatedCount > 0 && (
                                    <Button
                                        onClick={handleBatchGenerateAudioVideo}
                                        disabled={isBatchGenerating}
                                        variant="outline"
                                        size="sm"
                                        className="gap-1.5 h-8"
                                    >
                                        {isBatchGenerating ? (
                                            <>
                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                {batchProgress.type} {batchProgress.current}/{batchProgress.total}
                                            </>
                                        ) : (
                                            <>
                                                <Sparkles className="h-3.5 w-3.5" />
                                                配音+视频
                                            </>
                                        )}
                                    </Button>
                                )}
                            </div>
                        </div>

                        {/* Progress bar during generation */}
                        {isGenerating && (
                            <div className="flex items-center gap-3 mt-2">
                                <div className="flex-1 h-1 bg-muted rounded-full overflow-hidden relative">
                                    <div
                                        className="h-full bg-primary transition-all duration-500 rounded-full"
                                        style={{ width: `${progress}%` }}
                                    />
                                </div>
                                <span className="text-xs font-medium w-8 text-right">{Math.round(progress)}%</span>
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
                                <div className="flex-1 relative flex items-center justify-center p-4 overflow-hidden min-h-0">
                                    {selectedPanel && (
                                        <div className="relative w-full h-full flex items-center justify-center">
                                            {selectedPanel.imageUrl ? (
                                                <div className="relative rounded-lg shadow-2xl border border-border/50 bg-background max-h-full max-w-full overflow-hidden flex items-center justify-center">
                                                    <Image
                                                        src={selectedPanel.cleanImageUrl || selectedPanel.imageUrl}
                                                        alt={`Panel ${selectedPanelIndex + 1}`}
                                                        width={1024}
                                                        height={1024}
                                                        className="object-contain max-h-[calc(100vh-280px)] w-auto"
                                                    />

                                                    {/* Panel info overlay */}
                                                    <div className="absolute top-3 left-3 flex gap-2">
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
                                </div>

                                {/* Timeline */}
                                <div className="shrink-0 border-t bg-background">
                                    <UnifiedTimeline
                                        panels={panels}
                                        selectedIndex={selectedPanelIndex}
                                        onSelect={setSelectedPanelIndex}
                                        isGenerating={isGenerating}
                                        regeneratingPanelId={regeneratingPanel}
                                    />
                                </div>
                            </div>

                            {/* Right: Detail panel */}
                            <div className="w-[400px] border-l bg-background flex flex-col shrink-0">
                                {selectedPanel && (
                                    <PanelDetailTabs
                                        panel={selectedPanel}
                                        comicMode={project?.comicMode}
                                        onPanelChange={handlePanelChange}
                                        onSavePanel={handleSavePanel}
                                        hasUnsavedChanges={hasUnsavedChanges(selectedPanel.id)}
                                        isSaving={savingPanel === selectedPanel.id}
                                        onRegenerate={handleRegeneratePanel}
                                        isRegenerating={regeneratingPanel === selectedPanel.id}
                                        onGenerateAudio={handleGenerateAudio}
                                        onGenerateVideo={handleGenerateVideo}
                                        isGeneratingAudio={generatingAudioPanel === selectedPanel.id}
                                        isGeneratingVideo={generatingVideoPanel === selectedPanel.id}
                                        videoConfig={selectedVideoConfig}
                                        onVideoConfigChange={handleVideoConfigChange}
                                    />
                                )}
                            </div>
                        </div>
                    )}

                    {/* Quick export bar */}
                    {panels.length > 0 && (
                        <QuickExportBar
                            panelCount={panels.length}
                            panelsWithAudio={panelsWithAudio}
                            panelsWithVideo={panelsWithVideo}
                            hasFullMovie={!!project?.fullMovieUrl}
                            fullMovieUrl={project?.fullMovieUrl}
                            comicMode={project?.comicMode}
                            onExport={handleExport}
                        />
                    )}
                </main>
            </div>
        </div>
    );
}
