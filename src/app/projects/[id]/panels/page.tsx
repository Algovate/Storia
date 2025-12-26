"use client";

import { useState, useEffect, useRef, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Card, CardHeader, CardTitle, CardContent, ToastContainer, useToast } from "@/components/ui";
import { Header, Sidebar, PageContainer } from "@/components/layout";
import { PanelEditCard, PanelGenerateCard, SubtitleTypeToggle } from "@/components/project";
import type { SubtitleType } from "@/components/project";
import { LayoutGrid, Loader2, Edit2, BookText, Users, SaveAll, RotateCcw, AlertTriangle, Wand2, Play, Clock, AlertCircle, Music, Video, Headphones, Film } from "lucide-react";
import { cn } from "@/lib/utils";
import { getEntityNavigationSteps } from "@/lib/navigation";
import { isSpeakableText } from "@/lib/ttsUtils";
import type { Project, Panel } from "@/types/project";
import { ASPECT_RATIOS, type AspectRatioValue } from "@/lib/constants";

interface PanelsPageProps {
    params: Promise<{ id: string }>;
}

type ViewMode = "edit" | "generate";

export default function PanelsPage({ params }: PanelsPageProps) {
    const router = useRouter();
    const { id: projectId } = use(params);
    const [viewMode, setViewMode] = useState<ViewMode>("edit");
    const [isLoading, setIsLoading] = useState(true);
    const [project, setProject] = useState<Project | null>(null);
    const [panels, setPanels] = useState<Panel[]>([]);
    const [originalPanels, setOriginalPanels] = useState<Panel[]>([]);
    const [editingPanel, setEditingPanel] = useState<string | null>(null);
    const [savingPanel, setSavingPanel] = useState<string | null>(null);
    const [isBatchSaving, setIsBatchSaving] = useState(false);
    const [isRegenerating, setIsRegenerating] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [regeneratingPanel, setRegeneratingPanel] = useState<string | null>(null);
    const [startTime, setStartTime] = useState<number | null>(null);
    // Subtitle type state (controls which subtitles to display)
    const [subtitleType, setSubtitleType] = useState<SubtitleType>("all");
    const [selectedAspectRatio, setSelectedAspectRatio] = useState<AspectRatioValue>("1:1");
    // Batch audio/video generation
    const [isBatchGeneratingAudio, setIsBatchGeneratingAudio] = useState(false);
    const [isBatchGeneratingVideo, setIsBatchGeneratingVideo] = useState(false);
    const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0 });
    const toast = useToast();
    const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const singlePanelPollIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const toastRef = useRef(toast);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    // Cleanup all intervals on unmount
    useEffect(() => {
        return () => {
            if (pollingIntervalRef.current) {
                clearInterval(pollingIntervalRef.current);
                pollingIntervalRef.current = null;
            }
            if (singlePanelPollIntervalRef.current) {
                clearInterval(singlePanelPollIntervalRef.current);
                singlePanelPollIntervalRef.current = null;
            }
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
            } catch {
                toastRef.current.error("加载项目失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId]);

    // Poll for updates when generating
    useEffect(() => {
        // Early return if not generating - don't create interval
        if (!isGenerating || !projectId) {
            // Clear any existing interval when not generating
            if (pollingIntervalRef.current) {
                clearInterval(pollingIntervalRef.current);
                pollingIntervalRef.current = null;
            }
            return;
        }

        // Clear any existing interval first
        if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
        }

        // Only create interval if generating
        pollingIntervalRef.current = setInterval(async () => {
            try {
                const res = await fetch(`/api/projects/${projectId}`);
                if (res.ok) {
                    const data = await res.json();
                    const newPanels = data.panels || [];
                    const completedCount = newPanels.filter((p: Panel) => p.imageUrl || p.status === "APPROVED").length;
                    const totalCount = newPanels.length;

                    setPanels(newPanels);
                    setProject(data);
                    setOriginalPanels(JSON.parse(JSON.stringify(newPanels)));

                    if (completedCount === totalCount && totalCount > 0) {
                        setIsGenerating(false);
                        if (pollingIntervalRef.current) {
                            clearInterval(pollingIntervalRef.current);
                            pollingIntervalRef.current = null;
                        }
                        toastRef.current.success(`所有分镜生成完成！共 ${totalCount} 个`);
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

    function handlePanelChange(panelId: string, field: string, value: string) {
        setPanels((prev) => prev.map((p) => (p.id === panelId ? { ...p, [field]: value } : p)));
    }

    async function handleSavePanel(panelId: string) {
        const panel = panels.find((p) => p.id === panelId);
        if (!panel) return;

        setSavingPanel(panelId);
        try {
            const res = await fetch(`/api/projects/${projectId}/panels/${panelId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: panel.action,
                    emotion: panel.emotion,
                    cameraType: panel.cameraType,
                    dialogue: panel.dialogue,
                }),
            });

            if (!res.ok) {
                throw new Error("保存失败");
            }

            setOriginalPanels((prev) => prev.map((p) => (p.id === panelId ? { ...panel } : p)));
            setEditingPanel(null);
            toastRef.current.success("分镜已保存");
        } catch {
            toastRef.current.error("保存分镜失败，请稍后重试");
        } finally {
            setSavingPanel(null);
        }
    }

    async function handleBatchSave() {
        const changedPanels = panels.filter((panel, index) => {
            const original = originalPanels[index];
            if (!original) return true;
            return (
                panel.action !== original.action ||
                panel.emotion !== original.emotion ||
                panel.cameraType !== original.cameraType ||
                panel.dialogue !== original.dialogue
            );
        });

        if (changedPanels.length === 0) {
            toastRef.current.info("没有需要保存的更改");
            return;
        }

        setIsBatchSaving(true);
        let successCount = 0;
        let failCount = 0;

        for (const panel of changedPanels) {
            try {
                const res = await fetch(`/api/projects/${projectId}/panels/${panel.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        action: panel.action,
                        emotion: panel.emotion,
                        cameraType: panel.cameraType,
                        dialogue: panel.dialogue,
                    }),
                });

                if (res.ok) {
                    successCount++;
                } else {
                    failCount++;
                }
            } catch {
                failCount++;
            }
        }

        const res = await fetch(`/api/projects/${projectId}`);
        const data = await res.json();
        setOriginalPanels(JSON.parse(JSON.stringify(data.panels || [])));

        setIsBatchSaving(false);
        setEditingPanel(null);

        if (successCount > 0) {
            toastRef.current.success(`已保存 ${successCount} 个分镜${failCount > 0 ? `，${failCount} 个失败` : ""}`);
        } else {
            toastRef.current.error("批量保存失败");
        }
    }

    async function handleRegeneratePanels() {
        if (!project?.story?.rawText) {
            toastRef.current.error("无法重新生成：缺少故事文本");
            return;
        }

        if (!confirm("重新解析故事将删除所有现有分镜和角色，是否继续？")) {
            return;
        }

        setIsRegenerating(true);
        try {
            const res = await fetch(`/api/projects/${projectId}/story/parse`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ rawText: project.story.rawText }),
            });

            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.error || "重新解析失败");
            }

            const projectRes = await fetch(`/api/projects/${projectId}`);
            const projectData = await projectRes.json();
            setProject(projectData);
            const fetchedPanels = projectData.panels || [];
            setPanels(fetchedPanels);
            setOriginalPanels(JSON.parse(JSON.stringify(fetchedPanels)));

            toastRef.current.success("分镜已重新生成");
        } catch (err) {
            toastRef.current.error(err instanceof Error ? err.message : "重新生成分镜失败");
        } finally {
            setIsRegenerating(false);
        }
    }

    async function startGeneration() {
        setIsGenerating(true);
        setStartTime(Date.now());

        try {
            const res = await fetch(`/api/projects/${projectId}/panels/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    generateAll: true,
                    aspectRatio: selectedAspectRatio
                }),
            });

            if (!res.ok) {
                const errorData = await res.json();
                toastRef.current.error(`生成失败: ${errorData.error || "未知错误"}`);
                setIsGenerating(false);
                if (pollingIntervalRef.current) {
                    clearInterval(pollingIntervalRef.current);
                    pollingIntervalRef.current = null;
                }
                return;
            }

            toastRef.current.success("开始批量生成漫画，请稍候...");

            const projectRes = await fetch(`/api/projects/${projectId}`);
            const projectData = await projectRes.json();
            setProject(projectData);
            setPanels(projectData.panels || []);
        } catch {
            toastRef.current.error("生成过程中出现错误，请稍后重试");
            setIsGenerating(false);
            if (pollingIntervalRef.current) {
                clearInterval(pollingIntervalRef.current);
                pollingIntervalRef.current = null;
            }
        }
    }

    async function regenerateSinglePanel(panelId: string) {
        // Clear any existing single panel polling
        if (singlePanelPollIntervalRef.current) {
            clearInterval(singlePanelPollIntervalRef.current);
            singlePanelPollIntervalRef.current = null;
        }

        setRegeneratingPanel(panelId);
        try {
            const res = await fetch(`/api/projects/${projectId}/panels/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    panelId,
                    aspectRatio: selectedAspectRatio
                }),
            });

            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.error || "生成失败");
            }

            toastRef.current.success("开始重新生成该分镜...");

            singlePanelPollIntervalRef.current = setInterval(async () => {
                try {
                    const projectRes = await fetch(`/api/projects/${projectId}`);
                    if (projectRes.ok) {
                        const projectData = await projectRes.json();
                        const updatedPanel = projectData.panels?.find((p: any) => p.id === panelId);
                        if (updatedPanel?.imageUrl) {
                            setProject(projectData);
                            setPanels(projectData.panels || []);
                            setOriginalPanels(JSON.parse(JSON.stringify(projectData.panels || [])));
                            if (singlePanelPollIntervalRef.current) {
                                clearInterval(singlePanelPollIntervalRef.current);
                                singlePanelPollIntervalRef.current = null;
                            }
                            setRegeneratingPanel(null);
                            toastRef.current.success("分镜重新生成完成");
                        }
                    }
                } catch (err) {
                    console.error("Failed to poll panel:", err);
                }
            }, 2000);

            // Timeout after 60 seconds
            setTimeout(() => {
                if (singlePanelPollIntervalRef.current) {
                    clearInterval(singlePanelPollIntervalRef.current);
                    singlePanelPollIntervalRef.current = null;
                }
                setRegeneratingPanel(null);
            }, 60000);
        } catch (err) {
            toastRef.current.error(err instanceof Error ? err.message : "重新生成失败");
            setRegeneratingPanel(null);
            if (singlePanelPollIntervalRef.current) {
                clearInterval(singlePanelPollIntervalRef.current);
                singlePanelPollIntervalRef.current = null;
            }
        }
    }

    async function handleGenerateAudio(panelId: string) {
        try {
            toastRef.current.info("开始生成旁白...");
            const res = await fetch(`/api/projects/${projectId}/audio/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId }),
            });

            if (!res.ok) throw new Error("生成旁白失败");

            const data = await res.json();

            // Refresh panel data
            setPanels(prev => prev.map(p => p.id === panelId ? { ...p, audioUrl: data.audioUrl } : p));
            toastRef.current.success("旁白生成成功");
        } catch {
            toastRef.current.error("旁白生成过程中出现错误");
        }
    }

    async function handleGenerateVideo(panelId: string) {
        try {
            toastRef.current.info("开始生成动效视频...");
            const res = await fetch(`/api/projects/${projectId}/video/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId, duration: 5 }),
            });

            if (!res.ok) throw new Error("生成视频失败");

            const data = await res.json();

            // Refresh panel data
            setPanels(prev => prev.map(p => p.id === panelId ? { ...p, videoUrl: data.videoUrl } : p));
            toastRef.current.success("动效视频生成成功");

        } catch {
            toastRef.current.error("视频生成过程中出现错误");
        }
    }

    // Batch generate audio for all panels with dialogue/narration
    async function handleBatchGenerateAudio() {
        // Filter panels that have speakable content and no audio yet
        const eligiblePanels = panels.filter(p =>
            !p.audioUrl && isSpeakableText(p.dialogue || p.narration)
        );
        if (eligiblePanels.length === 0) {
            toastRef.current.info("没有需要生成旁白的分镜（已全部生成或无可朗读对话）");
            return;
        }

        setIsBatchGeneratingAudio(true);
        setBatchProgress({ current: 0, total: eligiblePanels.length });
        toastRef.current.info(`开始批量生成 ${eligiblePanels.length} 个旁白...`);

        let successCount = 0;
        for (let i = 0; i < eligiblePanels.length; i++) {
            const panel = eligiblePanels[i];
            setBatchProgress({ current: i + 1, total: eligiblePanels.length });

            try {
                const res = await fetch(`/api/projects/${projectId}/audio/generate`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ panelId: panel.id }),
                });

                if (res.ok) {
                    const data = await res.json();
                    setPanels(prev => prev.map(p => p.id === panel.id ? { ...p, audioUrl: data.audioUrl } : p));
                    successCount++;
                }
            } catch {
                console.error(`Failed to generate audio for panel ${panel.id}`);
            }
        }

        setIsBatchGeneratingAudio(false);
        setBatchProgress({ current: 0, total: 0 });
        toastRef.current.success(`批量旁白生成完成：${successCount}/${eligiblePanels.length} 成功`);
    }

    // Batch regenerate audio for all panels (including those with existing audio)
    async function handleBatchRegenerateAudio() {
        const eligiblePanels = panels.filter(p => p.dialogue || p.narration);
        if (eligiblePanels.length === 0) {
            toastRef.current.info("没有可生成旁白的分镜（无对话内容）");
            return;
        }

        setIsBatchGeneratingAudio(true);
        setBatchProgress({ current: 0, total: eligiblePanels.length });
        toastRef.current.info(`开始重新生成 ${eligiblePanels.length} 个旁白...`);

        let successCount = 0;
        for (let i = 0; i < eligiblePanels.length; i++) {
            const panel = eligiblePanels[i];
            setBatchProgress({ current: i + 1, total: eligiblePanels.length });

            try {
                const res = await fetch(`/api/projects/${projectId}/audio/generate`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ panelId: panel.id }),
                });

                if (res.ok) {
                    const data = await res.json();
                    setPanels(prev => prev.map(p => p.id === panel.id ? { ...p, audioUrl: data.audioUrl } : p));
                    successCount++;
                }
            } catch {
                console.error(`Failed to regenerate audio for panel ${panel.id}`);
            }
        }

        setIsBatchGeneratingAudio(false);
        setBatchProgress({ current: 0, total: 0 });
        toastRef.current.success(`批量旁白重新生成完成：${successCount}/${eligiblePanels.length} 成功`);
    }

    // Batch generate video for all panels with images
    async function handleBatchGenerateVideo() {
        const eligiblePanels = panels.filter(p => p.imageUrl && !p.videoUrl);
        if (eligiblePanels.length === 0) {
            toastRef.current.info("没有需要生成视频的分镜（已全部生成或无图片）");
            return;
        }

        // Check if any panels need audio generated first (only for speakable content)
        const panelsNeedingAudio = eligiblePanels.filter(p =>
            !p.audioUrl && isSpeakableText(p.dialogue || p.narration)
        );

        setIsBatchGeneratingVideo(true);

        // Step 1: Auto-generate audio for panels that need it
        if (panelsNeedingAudio.length > 0) {
            toastRef.current.info(`先为 ${panelsNeedingAudio.length} 个分镜生成旁白...`);
            setBatchProgress({ current: 0, total: panelsNeedingAudio.length });

            for (let i = 0; i < panelsNeedingAudio.length; i++) {
                const panel = panelsNeedingAudio[i];
                setBatchProgress({ current: i + 1, total: panelsNeedingAudio.length });

                try {
                    const res = await fetch(`/api/projects/${projectId}/audio/generate`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ panelId: panel.id }),
                    });

                    if (res.ok) {
                        const data = await res.json();
                        setPanels(prev => prev.map(p => p.id === panel.id ? { ...p, audioUrl: data.audioUrl } : p));
                    }
                } catch {
                    console.error(`Failed to generate audio for panel ${panel.id}`);
                }
            }
        }

        // Step 2: Generate videos
        toastRef.current.info(`开始批量生成 ${eligiblePanels.length} 个动效视频...`);
        setBatchProgress({ current: 0, total: eligiblePanels.length });

        let successCount = 0;
        for (let i = 0; i < eligiblePanels.length; i++) {
            const panel = eligiblePanels[i];
            setBatchProgress({ current: i + 1, total: eligiblePanels.length });

            try {
                const res = await fetch(`/api/projects/${projectId}/video/generate`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ panelId: panel.id, duration: 5 }),
                });

                if (res.ok) {
                    const data = await res.json();
                    setPanels(prev => prev.map(p => p.id === panel.id ? { ...p, videoUrl: data.videoUrl } : p));
                    successCount++;
                }
            } catch {
                console.error(`Failed to generate video for panel ${panel.id}`);
            }
        }

        setIsBatchGeneratingVideo(false);
        setBatchProgress({ current: 0, total: 0 });
        toastRef.current.success(`批量视频生成完成：${successCount}/${eligiblePanels.length} 成功`);

        // Auto-stitch full movie if any videos were generated
        if (successCount > 0) {
            await handleStitchFullMovie();
        }
    }

    // Batch regenerate video for all panels (including those with existing video)
    async function handleBatchRegenerateVideo() {
        const eligiblePanels = panels.filter(p => p.imageUrl);
        if (eligiblePanels.length === 0) {
            toastRef.current.info("没有可生成视频的分镜（无图片）");
            return;
        }

        setIsBatchGeneratingVideo(true);
        setBatchProgress({ current: 0, total: eligiblePanels.length });
        toastRef.current.info(`开始重新生成 ${eligiblePanels.length} 个动效视频...`);

        let successCount = 0;
        for (let i = 0; i < eligiblePanels.length; i++) {
            const panel = eligiblePanels[i];
            setBatchProgress({ current: i + 1, total: eligiblePanels.length });

            try {
                const res = await fetch(`/api/projects/${projectId}/video/generate`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ panelId: panel.id, duration: 5 }),
                });

                if (res.ok) {
                    const data = await res.json();
                    setPanels(prev => prev.map(p => p.id === panel.id ? { ...p, videoUrl: data.videoUrl } : p));
                    successCount++;
                }
            } catch {
                console.error(`Failed to regenerate video for panel ${panel.id}`);
            }
        }

        setIsBatchGeneratingVideo(false);
        setBatchProgress({ current: 0, total: 0 });
        toastRef.current.success(`批量视频重新生成完成：${successCount}/${eligiblePanels.length} 成功`);

        // Auto-stitch full movie if any videos were generated
        if (successCount > 0) {
            await handleStitchFullMovie();
        }
    }

    // Stitch full movie from all panel videos
    async function handleStitchFullMovie() {
        toastRef.current.info("正在合成完整影片...");
        try {
            const res = await fetch(`/api/projects/${projectId}/video/stitch`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
            });

            if (res.ok) {
                const data = await res.json();
                // Update project with full movie URL
                setProject(prev => prev ? { ...prev, fullMovieUrl: data.fullMovieUrl } : prev);
                toastRef.current.success("完整影片合成成功！");
            } else {
                const err = await res.json();
                toastRef.current.error(`合成失败: ${err.error || "未知错误"}`);
            }
        } catch {
            toastRef.current.error("完整影片合成失败");
        }
    }

    function formatElapsedTime(ms: number): string {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        if (minutes > 0) {
            return `${minutes}分${remainingSeconds}秒`;
        }
        return `${remainingSeconds}秒`;
    }

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    const sidebarSteps = getEntityNavigationSteps(projectId, project);
    const unsavedCount = panels.filter((panel, index) => {
        const original = originalPanels[index];
        if (!original) return false;
        return (
            panel.action !== original.action ||
            panel.emotion !== original.emotion ||
            panel.cameraType !== original.cameraType ||
            panel.dialogue !== original.dialogue
        );
    }).length;

    const completedCount = panels.filter((p) => p.cameraType && p.emotion).length;
    const completionRate = panels.length > 0 ? Math.round((completedCount / panels.length) * 100) : 0;
    const generatedCount = panels.filter((p) => p.imageUrl || p.status === "APPROVED").length;
    const progress = panels.length > 0 ? (generatedCount / panels.length) * 100 : 0;
    const elapsedTime = startTime ? Date.now() - startTime : 0;

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <ToastContainer toasts={toast.toasts} onClose={toast.removeToast} />
            <Header showNewProject={true} projectName={project?.name} projectStatus={project?.status} />

            <div className="flex flex-1 overflow-hidden">
                <Sidebar projectId={projectId} steps={sidebarSteps} />

                <main className="flex-1 overflow-y-auto">
                    <div className="py-4">
                        <PageContainer maxWidth="6xl">
                            {/* Compact header: Title, description, progress, and controls */}
                            <div className="mb-4 space-y-3">
                                {/* First row: Title and controls */}
                                <div className="flex items-center justify-between gap-4 flex-wrap">
                                    {/* Left: Icon, title, description */}
                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                        <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                                            <LayoutGrid className="h-5 w-5 text-primary" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <h1 className="text-xl font-semibold tracking-tight truncate">漫画格管理</h1>
                                            <p className="text-xs text-muted-foreground truncate">编辑分镜设置并生成漫画格图像</p>
                                        </div>
                                    </div>

                                    {/* Right: View mode switcher and version toggle */}
                                    <div className="flex items-center gap-2 flex-shrink-0">
                                        {/* Aspect Ratio Selector (visible in generate mode) */}
                                        {viewMode === "generate" && (
                                            <div className="flex items-center gap-2 mr-2">
                                                <span className="text-xs text-muted-foreground whitespace-nowrap">比例:</span>
                                                <select
                                                    value={selectedAspectRatio}
                                                    onChange={(e) => setSelectedAspectRatio(e.target.value as AspectRatioValue)}
                                                    className="h-8 text-xs bg-background border border-input rounded-md px-2 focus:outline-none focus:ring-2 focus:ring-primary w-24"
                                                    disabled={isGenerating || isRegenerating}
                                                >
                                                    {ASPECT_RATIOS.map((ratio) => (
                                                        <option key={ratio.value} value={ratio.value}>
                                                            {ratio.label.split(" ")[0]}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        )}

                                        <div className="inline-flex items-center gap-1 bg-muted/50 p-1 rounded-lg">
                                            <Button
                                                variant={viewMode === "edit" ? "default" : "ghost"}
                                                onClick={() => setViewMode("edit")}
                                                size="sm"
                                                className={cn(
                                                    "gap-1.5 h-8 px-3",
                                                    viewMode === "edit" ? "shadow-sm" : ""
                                                )}
                                            >
                                                <Edit2 className="h-3.5 w-3.5" />
                                                分镜编辑
                                            </Button>
                                            <Button
                                                variant={viewMode === "generate" ? "default" : "ghost"}
                                                onClick={() => setViewMode("generate")}
                                                size="sm"
                                                className={cn(
                                                    "gap-1.5 h-8 px-3",
                                                    viewMode === "generate" ? "shadow-sm" : ""
                                                )}
                                            >
                                                <Wand2 className="h-3.5 w-3.5" />
                                                生成漫画
                                            </Button>
                                        </div>

                                        {/* Subtitle type toggle (only for Action Mode projects) */}
                                        {project?.comicMode === "action" && (
                                            <SubtitleTypeToggle
                                                value={subtitleType}
                                                onChange={setSubtitleType}
                                                size="sm"
                                            />
                                        )}

                                        {/* Re-parse story button */}
                                        {project?.story?.rawText && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={handleRegeneratePanels}
                                                disabled={isRegenerating}
                                                className="gap-1.5 h-8 text-muted-foreground hover:text-foreground"
                                            >
                                                {isRegenerating ? (
                                                    <>
                                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                        重新生成中...
                                                    </>
                                                ) : (
                                                    <>
                                                        <RotateCcw className="h-3.5 w-3.5" />
                                                        重新解析故事
                                                    </>
                                                )}
                                            </Button>
                                        )}
                                    </div>
                                </div>

                                {/* Second row: Progress bar and metrics */}
                                {panels.length > 0 && (
                                    <div className="flex items-center gap-4 px-1">
                                        {viewMode === "edit" ? (
                                            <>
                                                <div className="flex items-baseline gap-2">
                                                    <span className="text-lg font-bold text-primary">{panels.length}</span>
                                                    <span className="text-xs text-muted-foreground">总分镜</span>
                                                </div>
                                                <div className="flex items-center gap-2 flex-1">
                                                    <div className="flex-1 min-w-[100px] h-1.5 bg-muted rounded-full overflow-hidden">
                                                        <div
                                                            className="h-full bg-gradient-to-r from-primary to-primary/80 transition-all duration-300 rounded-full"
                                                            style={{ width: `${completionRate}%` }}
                                                        />
                                                    </div>
                                                    <span className="text-xs font-semibold text-primary min-w-[2.5rem]">{completionRate}%</span>
                                                </div>
                                                <div className="flex items-baseline gap-1.5">
                                                    <span className="text-sm font-semibold">{completedCount}</span>
                                                    <span className="text-xs text-muted-foreground">已完成</span>
                                                </div>
                                                {unsavedCount > 0 && (
                                                    <>
                                                        <div className="flex items-baseline gap-1.5">
                                                            <span className="text-sm font-semibold text-yellow-600 dark:text-yellow-400">{unsavedCount}</span>
                                                            <span className="text-xs text-muted-foreground">未保存</span>
                                                        </div>
                                                        <Button
                                                            variant="default"
                                                            onClick={handleBatchSave}
                                                            disabled={isBatchSaving}
                                                            size="sm"
                                                            className="gap-1.5 h-7"
                                                        >
                                                            {isBatchSaving ? (
                                                                <>
                                                                    <Loader2 className="h-3 w-3 animate-spin" />
                                                                    保存中...
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <SaveAll className="h-3 w-3" />
                                                                    保存所有
                                                                </>
                                                            )}
                                                        </Button>
                                                    </>
                                                )}
                                            </>
                                        ) : (
                                            <>
                                                <div className="flex items-baseline gap-2">
                                                    <span className="text-lg font-bold text-primary">{generatedCount}</span>
                                                    <span className="text-xs text-muted-foreground">/ {panels.length}</span>
                                                </div>
                                                {isGenerating ? (
                                                    <>
                                                        <div className="flex items-center gap-2 flex-1">
                                                            <div className="flex-1 min-w-[100px] h-1.5 bg-muted rounded-full overflow-hidden relative">
                                                                <div
                                                                    className={cn(
                                                                        "h-full transition-all duration-500 rounded-full",
                                                                        "bg-gradient-to-r from-primary via-primary/90 to-accent"
                                                                    )}
                                                                    style={{ width: `${progress}%` }}
                                                                />
                                                                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
                                                            </div>
                                                            <span className="text-xs font-semibold text-primary min-w-[2.5rem]">
                                                                {Math.round(progress)}%
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                                            <Clock className="h-3 w-3" />
                                                            <span>{formatElapsedTime(elapsedTime)}</span>
                                                        </div>
                                                    </>
                                                ) : (
                                                    <>
                                                        <div className="flex items-center gap-2 flex-1">
                                                            <div className="flex-1 min-w-[100px] h-1.5 bg-muted rounded-full overflow-hidden">
                                                                <div
                                                                    className="h-full bg-gradient-to-r from-primary to-primary/80 rounded-full"
                                                                    style={{ width: `${(generatedCount / panels.length) * 100}%` }}
                                                                />
                                                            </div>
                                                            <span className="text-xs font-semibold text-muted-foreground min-w-[2.5rem]">
                                                                {panels.length > 0 ? Math.round((generatedCount / panels.length) * 100) : 0}%
                                                            </span>
                                                        </div>
                                                    </>
                                                )}
                                                <Button
                                                    onClick={startGeneration}
                                                    disabled={isGenerating || panels.length === 0}
                                                    size="sm"
                                                    className="gap-1.5 h-7"
                                                >
                                                    {isGenerating ? (
                                                        <>
                                                            <Loader2 className="h-3 w-3 animate-spin" />
                                                            生成中...
                                                        </>
                                                    ) : generatedCount === panels.length && panels.length > 0 ? (
                                                        <>
                                                            <RotateCcw className="h-3 w-3" />
                                                            重新生成
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Play className="h-3 w-3" />
                                                            开始生成
                                                        </>
                                                    )}
                                                </Button>
                                            </>
                                        )}
                                    </div>
                                )}

                                {/* Third row: Batch Audio/Video Actions */}
                                {panels.length > 0 && viewMode === "edit" && (
                                    <div className="flex items-center gap-2 px-1 flex-wrap">
                                        <span className="text-xs text-muted-foreground mr-1">批量操作:</span>

                                        {/* Batch Audio */}
                                        <div className="flex items-center gap-1">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={handleBatchGenerateAudio}
                                                disabled={isBatchGeneratingAudio || isBatchGeneratingVideo}
                                                className="gap-1.5 h-7 text-xs"
                                            >
                                                {isBatchGeneratingAudio ? (
                                                    <>
                                                        <Loader2 className="h-3 w-3 animate-spin" />
                                                        {batchProgress.current}/{batchProgress.total}
                                                    </>
                                                ) : (
                                                    <>
                                                        <Headphones className="h-3 w-3" />
                                                        生成旁白
                                                    </>
                                                )}
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={handleBatchRegenerateAudio}
                                                disabled={isBatchGeneratingAudio || isBatchGeneratingVideo}
                                                className="gap-1 h-7 text-xs px-2"
                                                title="重新生成所有旁白"
                                            >
                                                <RotateCcw className="h-3 w-3" />
                                            </Button>
                                        </div>

                                        <div className="h-4 w-px bg-border" />

                                        {/* Batch Video */}
                                        <div className="flex items-center gap-1">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={handleBatchGenerateVideo}
                                                disabled={isBatchGeneratingAudio || isBatchGeneratingVideo}
                                                className="gap-1.5 h-7 text-xs"
                                            >
                                                {isBatchGeneratingVideo ? (
                                                    <>
                                                        <Loader2 className="h-3 w-3 animate-spin" />
                                                        {batchProgress.current}/{batchProgress.total}
                                                    </>
                                                ) : (
                                                    <>
                                                        <Film className="h-3 w-3" />
                                                        生成视频
                                                    </>
                                                )}
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={handleBatchRegenerateVideo}
                                                disabled={isBatchGeneratingAudio || isBatchGeneratingVideo}
                                                className="gap-1 h-7 text-xs px-2"
                                                title="重新生成所有视频"
                                            >
                                                <RotateCcw className="h-3 w-3" />
                                            </Button>
                                        </div>

                                        {/* Stats */}
                                        <div className="flex items-center gap-3 ml-auto text-xs text-muted-foreground">
                                            <span className="flex items-center gap-1">
                                                <Music className="h-3 w-3" />
                                                {panels.filter(p => p.audioUrl).length}/{panels.length}
                                            </span>
                                            <span className="flex items-center gap-1">
                                                <Video className="h-3 w-3" />
                                                {panels.filter(p => p.videoUrl).length}/{panels.length}
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {panels.length === 0 ? (
                                <Card>
                                    <CardContent className="py-20 text-center">
                                        <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center mx-auto mb-6 ring-1 ring-primary/20">
                                            <LayoutGrid className="h-10 w-10 text-primary" />
                                        </div>
                                        <h3 className="text-lg font-semibold mb-2">还没有分镜</h3>
                                        <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                                            请先完成故事解析，系统会自动生成分镜
                                        </p>
                                        <Link href={`/projects/${projectId}/story`}>
                                            <Button>
                                                <BookText className="mr-2 h-4 w-4" />
                                                返回故事输入
                                            </Button>
                                        </Link>
                                    </CardContent>
                                </Card>
                            ) : viewMode === "edit" ? (
                                <>
                                    {/* Status check card */}
                                    {(() => {
                                        const hasConfirmedCharacters = project?.characters?.some((c: any) => c.referenceImage?.isConfirmed);
                                        if (!hasConfirmedCharacters) {
                                            return (
                                                <Card className="mb-4 border-yellow-500/30 bg-yellow-50/50 dark:bg-yellow-900/10">
                                                    <CardContent className="py-3">
                                                        <div className="flex items-start gap-3">
                                                            <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 shrink-0 mt-0.5" />
                                                            <div className="flex-1">
                                                                <h4 className="font-semibold text-yellow-800 dark:text-yellow-200 mb-1">
                                                                    需要先确认角色
                                                                </h4>
                                                                <p className="text-sm text-yellow-700 dark:text-yellow-300 mb-3">
                                                                    生成分镜图像需要先确认主要角色的参考图像。请前往"角色"页面完成角色设置。
                                                                </p>
                                                                <Link href={`/projects/${projectId}/characters`}>
                                                                    <Button size="sm" variant="outline" className="border-yellow-500/30">
                                                                        <Users className="mr-2 h-3 w-3" />
                                                                        前往角色管理
                                                                    </Button>
                                                                </Link>
                                                            </div>
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            );
                                        }
                                        return null;
                                    })()}


                                    {/* Panels grid for editing */}
                                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                                        {panels.map((panel, index) => {
                                            const isEditing = editingPanel === panel.id;
                                            const isSaving = savingPanel === panel.id;
                                            const original = originalPanels[index];
                                            const hasUnsavedChanges = original && (
                                                panel.action !== original.action ||
                                                panel.emotion !== original.emotion ||
                                                panel.cameraType !== original.cameraType ||
                                                panel.dialogue !== original.dialogue
                                            );

                                            return (
                                                <PanelEditCard
                                                    key={panel.id}
                                                    panel={panel}
                                                    index={index}
                                                    isEditing={isEditing}
                                                    isSaving={isSaving}
                                                    hasUnsavedChanges={hasUnsavedChanges}
                                                    onEdit={() => setEditingPanel(panel.id)}
                                                    onCancel={() => setEditingPanel(null)}
                                                    onSave={() => handleSavePanel(panel.id)}
                                                    onChange={(field, value) => handlePanelChange(panel.id, field, value)}
                                                />
                                            );
                                        })}
                                    </div>
                                </>
                            ) : (
                                <>
                                    {/* Status check: Main character reference image */}
                                    {(() => {
                                        const mainCharacter = project?.characters?.find((c: any) => c.isMain);
                                        const hasGeneratedPanels = panels.some((p: any) => p.imageUrl);
                                        const needsRegeneration = hasGeneratedPanels && (!mainCharacter?.referenceImage?.isConfirmed);

                                        if (needsRegeneration) {
                                            return (
                                                <Card className="mb-4 border-yellow-200 dark:border-yellow-800 bg-yellow-50 dark:bg-yellow-900/20">
                                                    <CardContent className="py-3">
                                                        <div className="flex items-start gap-3">
                                                            <AlertCircle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 shrink-0 mt-0.5" />
                                                            <div className="flex-1">
                                                                <h3 className="font-semibold text-yellow-800 dark:text-yellow-200 mb-1">
                                                                    角色母图已更新
                                                                </h3>
                                                                <p className="text-sm text-yellow-700 dark:text-yellow-300">
                                                                    检测到角色母图已被重新生成，但仍有已生成的分镜图像。为了保持一致性，建议重新生成所有分镜图像。
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            );
                                        }

                                        if (!mainCharacter?.referenceImage?.isConfirmed) {
                                            return (
                                                <Card className="mb-4 border-yellow-200 dark:border-yellow-800 bg-yellow-50 dark:bg-yellow-900/20">
                                                    <CardContent className="py-3">
                                                        <div className="flex items-start gap-3">
                                                            <AlertCircle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 shrink-0 mt-0.5" />
                                                            <div className="flex-1">
                                                                <h3 className="font-semibold text-yellow-800 dark:text-yellow-200 mb-1">
                                                                    需要先确认角色母图
                                                                </h3>
                                                                <p className="text-sm text-yellow-700 dark:text-yellow-300 mb-3">
                                                                    主角色的参考图像尚未确认。请先前往"角色"页面生成并确认角色母图。
                                                                </p>
                                                                <Link href={`/projects/${projectId}/characters`}>
                                                                    <Button variant="outline" size="sm">
                                                                        <Users className="mr-2 h-4 w-4" />
                                                                        前往角色管理
                                                                    </Button>
                                                                </Link>
                                                            </div>
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            );
                                        }

                                        return null;
                                    })()}


                                    {/* Panels grid for generation */}
                                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                                        {panels.map((panel, index) => {
                                            const hasImage = !!panel.imageUrl;
                                            const isGeneratingThis = isGenerating && !hasImage && index < generatedCount + 1;
                                            const isRegeneratingThis = regeneratingPanel === panel.id;

                                            return (
                                                <PanelGenerateCard
                                                    key={panel.id}
                                                    panel={panel}
                                                    index={index}
                                                    isGenerating={isGeneratingThis}
                                                    isRegenerating={isRegeneratingThis}
                                                    onRegenerate={() => regenerateSinglePanel(panel.id)}
                                                    onGenerateAudio={() => handleGenerateAudio(panel.id)}
                                                    onGenerateVideo={() => handleGenerateVideo(panel.id)}
                                                    comicMode={project?.comicMode}
                                                    subtitleType={subtitleType}
                                                />
                                            );
                                        })}
                                    </div>
                                </>
                            )}
                        </PageContainer>
                    </div>
                </main>
            </div>
        </div>
    );
}

