"use client";

import { useState, useEffect, useRef, use } from "react";
import Image from "next/image";
import { Card, CardContent, Badge, ToastContainer, useToast } from "@/components/ui";
import { Header, Sidebar, PageContainer } from "@/components/layout";
import {
    Loader2, Sparkles, Check, ChevronLeft, ChevronRight,
    Clapperboard, Clock, Camera, Wand2, Music, Zap, Volume2,
    Save
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getEntityNavigationSteps } from "@/lib/navigation";

interface VideoEditorPageProps {
    params: Promise<{ id: string }>;
}

interface Panel {
    id: string;
    order: number;
    action: string;
    dialogue?: string | null;
    imageUrl?: string | null;
    cleanImageUrl?: string | null;
    audioUrl?: string | null;
    videoUrl?: string | null;
    videoDuration?: number | null;
    cameraMotion?: string | null;
    transitionType?: string | null;
    sfxType?: string | null;
    bgmMood?: string | null;
}

interface Project {
    name: string;
    status: string;
    panels?: Panel[];
}

interface VideoConfig {
    panelId: string;
    duration: number;
    cameraMotion: string;
    transitionType: string;
    sfxSuggestions: string[];
    bgmMood: string;
    reasoning: string;
}

const CAMERA_MOTIONS = [
    { value: "static", label: "静止", icon: "□" },
    { value: "zoom_in", label: "推进", icon: "⊕" },
    { value: "zoom_out", label: "拉远", icon: "⊖" },
    { value: "pan_left", label: "左移", icon: "←" },
    { value: "pan_right", label: "右移", icon: "→" },
    { value: "shake", label: "震动", icon: "≋" },
];

const TRANSITIONS = [
    { value: "cut", label: "直切" },
    { value: "fade", label: "淡入" },
    { value: "dissolve", label: "溶解" },
    { value: "wipe", label: "划变" },
];

const BGM_MOODS = [
    { value: "tense", label: "紧张", color: "bg-red-500" },
    { value: "epic", label: "史诗", color: "bg-orange-500" },
    { value: "calm", label: "平静", color: "bg-blue-500" },
    { value: "sad", label: "悲伤", color: "bg-purple-500" },
    { value: "mysterious", label: "神秘", color: "bg-slate-500" },
];

export default function VideoEditorPage({ params }: VideoEditorPageProps) {
    const { id: projectId } = use(params);
    const [isLoading, setIsLoading] = useState(true);
    const [project, setProject] = useState<Project | null>(null);
    const [panels, setPanels] = useState<Panel[]>([]);
    const [selectedPanelIndex, setSelectedPanelIndex] = useState(0);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [configs, setConfigs] = useState<Map<string, VideoConfig>>(new Map());
    const [hasChanges, setHasChanges] = useState(false);

    const timelineRef = useRef<HTMLDivElement>(null);
    const toast = useToast();
    const toastRef = useRef(toast);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    // Fetch project data
    useEffect(() => {
        if (!projectId) return;

        async function fetchProject() {
            try {
                const res = await fetch(`/api/projects/${projectId}`);
                if (!res.ok) throw new Error("Failed to fetch project");
                const data = await res.json();
                setProject(data);
                const validPanels = data.panels?.filter((p: Panel) => p.imageUrl) || [];
                setPanels(validPanels);

                // Initialize configs from existing panel data
                const initialConfigs = new Map<string, VideoConfig>();
                validPanels.forEach((p: Panel) => {
                    initialConfigs.set(p.id, {
                        panelId: p.id,
                        duration: p.videoDuration || 5,
                        cameraMotion: p.cameraMotion || "static",
                        transitionType: p.transitionType || "cut",
                        sfxSuggestions: p.sfxType ? [p.sfxType] : [],
                        bgmMood: p.bgmMood || "calm",
                        reasoning: ""
                    });
                });
                setConfigs(initialConfigs);
            } catch {
                toastRef.current.error("加载项目失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId]);

    const selectedPanel = panels[selectedPanelIndex];
    const selectedConfig = selectedPanel ? configs.get(selectedPanel.id) : null;

    // AI Analysis
    async function handleAIAnalysis() {
        setIsAnalyzing(true);
        try {
            const res = await fetch(`/api/projects/${projectId}/video/analyze`, {
                method: "POST",
            });

            if (!res.ok) throw new Error("Analysis failed");

            const data = await res.json();
            const newConfigs = new Map(configs);

            data.configs.forEach((config: VideoConfig) => {
                newConfigs.set(config.panelId, config);
            });

            setConfigs(newConfigs);
            setHasChanges(true);
            toastRef.current.success(`已分析 ${data.configs.length} 个分镜`);
        } catch {
            toastRef.current.error("AI 分析失败");
        } finally {
            setIsAnalyzing(false);
        }
    }

    // Save configs
    async function handleSaveConfigs() {
        setIsSaving(true);
        try {
            const configsArray = Array.from(configs.values());
            const res = await fetch(`/api/projects/${projectId}/video/analyze`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ configs: configsArray }),
            });

            if (!res.ok) throw new Error("Save failed");

            setHasChanges(false);
            toastRef.current.success("配置已保存");
        } catch {
            toastRef.current.error("保存失败");
        } finally {
            setIsSaving(false);
        }
    }

    // Update config for selected panel
    function updateConfig(field: keyof VideoConfig, value: string | number | string[]) {
        if (!selectedPanel) return;

        const newConfigs = new Map(configs);
        const current = newConfigs.get(selectedPanel.id) || {
            panelId: selectedPanel.id,
            duration: 5,
            cameraMotion: "static",
            transitionType: "cut",
            sfxSuggestions: [],
            bgmMood: "calm",
            reasoning: ""
        };

        newConfigs.set(selectedPanel.id, { ...current, [field]: value });
        setConfigs(newConfigs);
        setHasChanges(true);
    }

    // Calculate total duration
    const totalDuration = Array.from(configs.values()).reduce((sum, c) => sum + c.duration, 0);

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="text-sm text-muted-foreground">加载中...</p>
                </div>
            </div>
        );
    }

    const sidebarSteps = getEntityNavigationSteps(projectId, project || {});

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <ToastContainer toasts={toast.toasts} onClose={toast.removeToast} />
            <Header showNewProject={true} projectName={project?.name} projectStatus={project?.status} />

            <div className="flex flex-1 overflow-hidden">
                <Sidebar projectId={projectId} steps={sidebarSteps} />

                <main className="flex-1 overflow-y-auto">
                    <div className="py-6">
                        <PageContainer maxWidth="6xl">
                            {/* Page Header */}
                            <div className="mb-6">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-orange-500/20 via-red-500/20 to-pink-500/10 flex items-center justify-center shadow-lg shadow-orange-500/10">
                                            <Clapperboard className="h-6 w-6 text-orange-500" />
                                        </div>
                                        <div>
                                            <h1 className="text-2xl font-bold tracking-tight">视频剪辑</h1>
                                            <p className="text-sm text-muted-foreground">
                                                AI 辅助设计节奏、镜头、音效
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-3">
                                        <Badge variant="secondary" className="text-sm">
                                            <Clock className="h-3.5 w-3.5 mr-1" />
                                            总时长: {totalDuration.toFixed(1)}s
                                        </Badge>

                                        <button
                                            onClick={handleAIAnalysis}
                                            disabled={isAnalyzing || panels.length === 0}
                                            className={cn(
                                                "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                                                "bg-gradient-to-r from-purple-500 to-pink-500 text-white",
                                                "hover:from-purple-600 hover:to-pink-600",
                                                "disabled:opacity-50 disabled:cursor-not-allowed"
                                            )}
                                        >
                                            {isAnalyzing ? (
                                                <Loader2 className="h-4 w-4 animate-spin" />
                                            ) : (
                                                <Wand2 className="h-4 w-4" />
                                            )}
                                            AI 分析
                                        </button>

                                        {hasChanges && (
                                            <button
                                                onClick={handleSaveConfigs}
                                                disabled={isSaving}
                                                className={cn(
                                                    "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                                                    "bg-green-500 text-white hover:bg-green-600",
                                                    "disabled:opacity-50"
                                                )}
                                            >
                                                {isSaving ? (
                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                ) : (
                                                    <Save className="h-4 w-4" />
                                                )}
                                                保存配置
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {panels.length === 0 ? (
                                <Card className="border-dashed border-2 py-16">
                                    <CardContent className="text-center">
                                        <Clapperboard className="h-12 w-12 mx-auto mb-4 text-muted-foreground/30" />
                                        <h3 className="text-lg font-semibold mb-2">暂无分镜</h3>
                                        <p className="text-sm text-muted-foreground">
                                            请先在分镜页面生成漫画图片
                                        </p>
                                    </CardContent>
                                </Card>
                            ) : (
                                <div className="grid lg:grid-cols-3 gap-6">
                                    {/* Left: Timeline & Preview */}
                                    <div className="lg:col-span-2 space-y-4">
                                        {/* Timeline */}
                                        <Card className="border-0 shadow-lg overflow-hidden">
                                            <div className="p-3 border-b bg-muted/20 flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <Clock className="h-4 w-4 text-muted-foreground" />
                                                    <span className="text-sm font-medium">时间轴</span>
                                                </div>
                                                <span className="text-xs text-muted-foreground">
                                                    {panels.length} 个分镜
                                                </span>
                                            </div>
                                            <div
                                                ref={timelineRef}
                                                className="flex gap-1 p-3 overflow-x-auto scrollbar-thin"
                                            >
                                                {panels.map((panel, index) => {
                                                    const config = configs.get(panel.id);
                                                    const widthPercent = Math.max(40, (config?.duration || 5) * 20);
                                                    const isSelected = index === selectedPanelIndex;

                                                    return (
                                                        <div
                                                            key={panel.id}
                                                            className={cn(
                                                                "flex-shrink-0 rounded-lg overflow-hidden cursor-pointer transition-all",
                                                                "border-2",
                                                                isSelected ? "border-primary shadow-lg" : "border-transparent hover:border-muted-foreground/30"
                                                            )}
                                                            style={{ width: `${widthPercent}px` }}
                                                            onClick={() => setSelectedPanelIndex(index)}
                                                        >
                                                            <div className="relative aspect-video bg-black">
                                                                {panel.imageUrl && (
                                                                    <Image
                                                                        src={panel.cleanImageUrl || panel.imageUrl}
                                                                        alt={`Panel ${index + 1}`}
                                                                        fill
                                                                        className="object-cover"
                                                                        sizes="100px"
                                                                    />
                                                                )}
                                                                <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                                                                    <span className="text-white font-mono text-xs">
                                                                        {(config?.duration || 5).toFixed(1)}s
                                                                    </span>
                                                                </div>
                                                            </div>
                                                            <div className={cn(
                                                                "h-1",
                                                                BGM_MOODS.find(m => m.value === config?.bgmMood)?.color || "bg-blue-500"
                                                            )} />
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </Card>

                                        {/* Preview */}
                                        {selectedPanel && (
                                            <Card className="border-0 shadow-lg overflow-hidden bg-slate-900">
                                                <div className="aspect-video relative">
                                                    {selectedPanel.imageUrl && (
                                                        <Image
                                                            src={selectedPanel.cleanImageUrl || selectedPanel.imageUrl}
                                                            alt={`Panel ${selectedPanelIndex + 1}`}
                                                            fill
                                                            className="object-contain"
                                                            sizes="800px"
                                                        />
                                                    )}
                                                    {/* Overlay info */}
                                                    <div className="absolute top-3 left-3 flex gap-2">
                                                        <Badge className="bg-black/60 text-white">
                                                            #{selectedPanelIndex + 1}
                                                        </Badge>
                                                        {selectedPanel.audioUrl && (
                                                            <Badge className="bg-purple-500/80 text-white">
                                                                <Volume2 className="h-3 w-3 mr-1" />
                                                                配音
                                                            </Badge>
                                                        )}
                                                        {selectedPanel.videoUrl && (
                                                            <Badge className="bg-green-500/80 text-white">
                                                                <Check className="h-3 w-3 mr-1" />
                                                                已生成
                                                            </Badge>
                                                        )}
                                                    </div>

                                                    {/* Navigation */}
                                                    <button
                                                        onClick={() => setSelectedPanelIndex(Math.max(0, selectedPanelIndex - 1))}
                                                        disabled={selectedPanelIndex === 0}
                                                        className="absolute left-2 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 disabled:opacity-30"
                                                    >
                                                        <ChevronLeft className="h-6 w-6" />
                                                    </button>
                                                    <button
                                                        onClick={() => setSelectedPanelIndex(Math.min(panels.length - 1, selectedPanelIndex + 1))}
                                                        disabled={selectedPanelIndex === panels.length - 1}
                                                        className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 disabled:opacity-30"
                                                    >
                                                        <ChevronRight className="h-6 w-6" />
                                                    </button>
                                                </div>

                                                {/* Action text */}
                                                <div className="p-3 bg-slate-800 text-white text-sm">
                                                    {selectedPanel.action}
                                                </div>
                                            </Card>
                                        )}
                                    </div>

                                    {/* Right: Config Panel */}
                                    <div className="space-y-4">
                                        {selectedConfig && (
                                            <>
                                                {/* Duration */}
                                                <Card className="border-0 shadow-lg">
                                                    <CardContent className="p-4">
                                                        <div className="flex items-center justify-between mb-3">
                                                            <div className="flex items-center gap-2">
                                                                <Clock className="h-4 w-4 text-muted-foreground" />
                                                                <span className="font-medium text-sm">时长</span>
                                                            </div>
                                                            <span className="text-lg font-bold text-primary">
                                                                {selectedConfig.duration}s
                                                            </span>
                                                        </div>
                                                        <input
                                                            type="range"
                                                            min="1"
                                                            max="10"
                                                            step="0.5"
                                                            value={selectedConfig.duration}
                                                            onChange={(e) => updateConfig("duration", parseFloat(e.target.value))}
                                                            className="w-full accent-primary"
                                                        />
                                                        <div className="flex justify-between text-xs text-muted-foreground mt-1">
                                                            <span>1s</span>
                                                            <span>10s</span>
                                                        </div>
                                                    </CardContent>
                                                </Card>

                                                {/* Camera Motion */}
                                                <Card className="border-0 shadow-lg">
                                                    <CardContent className="p-4">
                                                        <div className="flex items-center gap-2 mb-3">
                                                            <Camera className="h-4 w-4 text-muted-foreground" />
                                                            <span className="font-medium text-sm">镜头运动</span>
                                                        </div>
                                                        <div className="grid grid-cols-3 gap-2">
                                                            {CAMERA_MOTIONS.map((motion) => (
                                                                <button
                                                                    key={motion.value}
                                                                    onClick={() => updateConfig("cameraMotion", motion.value)}
                                                                    className={cn(
                                                                        "flex flex-col items-center gap-1 p-2 rounded-lg text-xs transition-all",
                                                                        selectedConfig.cameraMotion === motion.value
                                                                            ? "bg-primary text-primary-foreground"
                                                                            : "bg-muted/50 hover:bg-muted"
                                                                    )}
                                                                >
                                                                    <span className="text-lg">{motion.icon}</span>
                                                                    <span>{motion.label}</span>
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </CardContent>
                                                </Card>

                                                {/* Transition */}
                                                <Card className="border-0 shadow-lg">
                                                    <CardContent className="p-4">
                                                        <div className="flex items-center gap-2 mb-3">
                                                            <Zap className="h-4 w-4 text-muted-foreground" />
                                                            <span className="font-medium text-sm">转场效果</span>
                                                        </div>
                                                        <div className="grid grid-cols-4 gap-2">
                                                            {TRANSITIONS.map((trans) => (
                                                                <button
                                                                    key={trans.value}
                                                                    onClick={() => updateConfig("transitionType", trans.value)}
                                                                    className={cn(
                                                                        "p-2 rounded-lg text-xs font-medium transition-all",
                                                                        selectedConfig.transitionType === trans.value
                                                                            ? "bg-primary text-primary-foreground"
                                                                            : "bg-muted/50 hover:bg-muted"
                                                                    )}
                                                                >
                                                                    {trans.label}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </CardContent>
                                                </Card>

                                                {/* BGM Mood */}
                                                <Card className="border-0 shadow-lg">
                                                    <CardContent className="p-4">
                                                        <div className="flex items-center gap-2 mb-3">
                                                            <Music className="h-4 w-4 text-muted-foreground" />
                                                            <span className="font-medium text-sm">BGM 氛围</span>
                                                        </div>
                                                        <div className="flex flex-wrap gap-2">
                                                            {BGM_MOODS.map((mood) => (
                                                                <button
                                                                    key={mood.value}
                                                                    onClick={() => updateConfig("bgmMood", mood.value)}
                                                                    className={cn(
                                                                        "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all",
                                                                        selectedConfig.bgmMood === mood.value
                                                                            ? `${mood.color} text-white`
                                                                            : "bg-muted/50 hover:bg-muted"
                                                                    )}
                                                                >
                                                                    <span className={cn(
                                                                        "h-2 w-2 rounded-full",
                                                                        mood.color
                                                                    )} />
                                                                    {mood.label}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </CardContent>
                                                </Card>

                                                {/* AI Reasoning */}
                                                {selectedConfig.reasoning && (
                                                    <Card className="border-0 shadow-lg bg-gradient-to-br from-purple-500/5 to-pink-500/5">
                                                        <CardContent className="p-4">
                                                            <div className="flex items-center gap-2 mb-2">
                                                                <Sparkles className="h-4 w-4 text-purple-500" />
                                                                <span className="font-medium text-sm">AI 推理</span>
                                                            </div>
                                                            <p className="text-xs text-muted-foreground">
                                                                {selectedConfig.reasoning}
                                                            </p>
                                                        </CardContent>
                                                    </Card>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>
                            )}
                        </PageContainer>
                    </div>
                </main>
            </div>
        </div>
    );
}
