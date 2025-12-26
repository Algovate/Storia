"use client";

import { useState, useEffect, useRef, useCallback, use } from "react";
import Image from "next/image";
import { Card, CardContent, Badge, ToastContainer, useToast } from "@/components/ui";
import { Header, Sidebar, PageContainer } from "@/components/layout";
import {
    Loader2, Download, FileImage, Package, Smartphone, ExternalLink,
    X, ChevronLeft, ChevronRight, Music, Video, Clapperboard,
    Settings2, Images, Film, Headphones, Sparkles, Check
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getEntityNavigationSteps } from "@/lib/navigation";
import { ASPECT_RATIOS, type AspectRatioValue } from "@/lib/constants";

interface ExportPageProps {
    params: Promise<{ id: string }>;
}

interface Panel {
    id: string;
    order: number;
    imageUrl?: string | null;
    cleanImageUrl?: string | null;
    comicImageUrl?: string | null;
    audioUrl?: string | null;
    videoUrl?: string | null;
    dialogue?: string | null;
}

interface Project {
    name: string;
    status: string;
    comicMode?: string;
    fullMovieUrl?: string | null;
    panels?: Panel[];
}

type ExportCategory = "images" | "audio" | "video";

export default function ExportPage({ params }: ExportPageProps) {
    const { id: projectId } = use(params);
    const [isLoading, setIsLoading] = useState(true);
    const [project, setProject] = useState<Project | null>(null);
    const [panels, setPanels] = useState<Panel[]>([]);
    const [selectedVersion, setSelectedVersion] = useState<"comic" | "clean">("clean");
    const [selectedResolution, setSelectedResolution] = useState<AspectRatioValue>("16:9");
    const [expandedImage, setExpandedImage] = useState<string | null>(null);
    const [expandedIndex, setExpandedIndex] = useState<number>(0);
    const [activeCategory, setActiveCategory] = useState<ExportCategory>("images");

    // Export states
    const [exportingItem, setExportingItem] = useState<string | null>(null);

    const scrollContainerRef = useRef<HTMLDivElement>(null);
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
                setPanels(data.panels?.filter((p: Panel) => p.imageUrl) || []);
            } catch {
                toastRef.current.error("加载项目失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId]);

    // Horizontal scroll with mouse wheel
    const handleWheel = useCallback((e: WheelEvent) => {
        if (scrollContainerRef.current) {
            e.preventDefault();
            scrollContainerRef.current.scrollLeft += e.deltaY;
        }
    }, []);

    useEffect(() => {
        const container = scrollContainerRef.current;
        if (container) {
            container.addEventListener("wheel", handleWheel, { passive: false });
            return () => container.removeEventListener("wheel", handleWheel);
        }
    }, [handleWheel]);

    // Get panel image URL based on version
    const getPanelUrl = useCallback((panel: Panel): string => {
        const isActionMode = project?.comicMode === "action";
        if (isActionMode && selectedVersion === "clean") {
            return panel.cleanImageUrl || panel.imageUrl || "";
        } else if (isActionMode && selectedVersion === "comic") {
            return panel.comicImageUrl || panel.imageUrl || "";
        }
        return panel.imageUrl || "";
    }, [project?.comicMode, selectedVersion]);

    // Stats
    const panelsWithDialogue = panels.filter(p => p.dialogue).length;
    const panelsWithAudio = panels.filter(p => p.audioUrl).length;
    const panelsWithVideo = panels.filter(p => p.videoUrl).length;

    // Generic export handler
    async function handleExport(format: string, itemKey: string) {
        if (panels.length === 0) {
            toastRef.current.error("没有可导出的分镜");
            return;
        }

        setExportingItem(itemKey);

        try {
            const resolution = ASPECT_RATIOS.find(r => r.value === selectedResolution) || ASPECT_RATIOS[0];

            const res = await fetch(`/api/projects/${projectId}/export`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    format,
                    version: selectedVersion,
                    width: resolution.width,
                    height: resolution.height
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
                    setTimeout(() => {
                        toastRef.current.success("下载已开始");
                    }, 500);
                }
            }
        } catch {
            toastRef.current.error("导出过程中出现错误");
        } finally {
            setExportingItem(null);
        }
    }

    // Lightbox navigation
    const showPrevImage = () => {
        const newIndex = expandedIndex > 0 ? expandedIndex - 1 : panels.length - 1;
        setExpandedIndex(newIndex);
        setExpandedImage(getPanelUrl(panels[newIndex]));
    };

    const showNextImage = () => {
        const newIndex = expandedIndex < panels.length - 1 ? expandedIndex + 1 : 0;
        setExpandedIndex(newIndex);
        setExpandedImage(getPanelUrl(panels[newIndex]));
    };

    const openLightbox = (index: number) => {
        setExpandedIndex(index);
        setExpandedImage(getPanelUrl(panels[index]));
    };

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

    const isActionMode = project?.comicMode === "action";
    const sidebarSteps = getEntityNavigationSteps(projectId, project || {});

    // Export option component
    const ExportOption = ({
        icon: Icon,
        title,
        description,
        format,
        itemKey,
        accent = "primary",
        badge,
        disabled = false,
        isExternal = false
    }: {
        icon: React.ElementType;
        title: string;
        description: string;
        format: string;
        itemKey: string;
        accent?: "primary" | "green" | "blue" | "purple" | "red" | "orange";
        badge?: string;
        disabled?: boolean;
        isExternal?: boolean;
    }) => {
        const isExporting = exportingItem === itemKey;
        const accentColors = {
            primary: "from-primary/20 to-accent/20 text-primary hover:border-primary",
            green: "from-green-500/20 to-emerald-500/20 text-green-600 hover:border-green-500",
            blue: "from-blue-500/20 to-indigo-500/20 text-blue-600 hover:border-blue-500",
            purple: "from-purple-500/20 to-pink-500/20 text-purple-600 hover:border-purple-500",
            red: "from-red-500/20 to-orange-500/20 text-red-600 hover:border-red-500",
            orange: "from-orange-500/20 to-amber-500/20 text-orange-600 hover:border-orange-500"
        };

        return (
            <button
                onClick={() => handleExport(format, itemKey)}
                disabled={isExporting || disabled || panels.length === 0}
                className={cn(
                    "group relative flex items-center gap-4 p-4 rounded-xl border bg-card/50 backdrop-blur-sm",
                    "transition-all duration-300 hover:bg-card hover:shadow-lg hover:shadow-black/5",
                    "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-none",
                    accentColors[accent]
                )}
            >
                <div className={cn(
                    "h-12 w-12 rounded-xl bg-gradient-to-br flex items-center justify-center flex-shrink-0",
                    "transition-transform duration-300 group-hover:scale-110",
                    accentColors[accent]
                )}>
                    {isExporting ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                        <Icon className="h-5 w-5" />
                    )}
                </div>

                <div className="flex-1 text-left">
                    <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-foreground">{title}</h4>
                        {badge && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                                {badge}
                            </Badge>
                        )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
                </div>

                {isExternal && (
                    <ExternalLink className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                )}

                {!isExternal && !isExporting && (
                    <Download className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                )}
            </button>
        );
    };

    // Category tabs
    const categories: { key: ExportCategory; label: string; icon: React.ElementType; count?: number }[] = [
        { key: "images", label: "图片", icon: Images, count: panels.length },
        { key: "audio", label: "音频", icon: Headphones, count: panelsWithAudio },
        { key: "video", label: "视频", icon: Film, count: panelsWithVideo },
    ];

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
                            <div className="mb-8">
                                <div className="flex items-center gap-4">
                                    <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-primary/20 via-accent/20 to-primary/10 flex items-center justify-center shadow-lg shadow-primary/10">
                                        <Download className="h-6 w-6 text-primary" />
                                    </div>
                                    <div>
                                        <h1 className="text-2xl font-bold tracking-tight">导出中心</h1>
                                        <p className="text-muted-foreground">预览作品并选择导出格式</p>
                                    </div>
                                </div>
                            </div>

                            {/* Main Content - Two Column Layout */}
                            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                                {/* Left Column - Preview */}
                                <div className="lg:col-span-3 space-y-6">
                                    {/* Comic Strip Preview */}
                                    {panels.length > 0 ? (
                                        <Card className="overflow-hidden border-0 shadow-xl shadow-black/5 bg-gradient-to-b from-card to-card/80">
                                            <CardContent className="p-0">
                                                {/* Preview Header */}
                                                <div className="p-4 border-b bg-muted/20 backdrop-blur-sm">
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex items-center gap-3">
                                                            <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                                                                <FileImage className="h-4 w-4 text-primary" />
                                                            </div>
                                                            <div>
                                                                <h3 className="font-semibold text-sm">作品预览</h3>
                                                                <p className="text-xs text-muted-foreground">点击放大查看</p>
                                                            </div>
                                                        </div>
                                                        <Badge variant="secondary" className="font-mono">
                                                            {panels.length} 帧
                                                        </Badge>
                                                    </div>
                                                </div>

                                                {/* Filmstrip */}
                                                <div
                                                    ref={scrollContainerRef}
                                                    className="flex gap-3 p-4 overflow-x-auto scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent"
                                                    style={{ scrollBehavior: "smooth" }}
                                                >
                                                    {panels.map((panel, index) => (
                                                        <div
                                                            key={panel.id}
                                                            className="relative flex-shrink-0 group cursor-pointer"
                                                            onClick={() => openLightbox(index)}
                                                        >
                                                            <div className="relative w-36 aspect-[3/4] rounded-lg overflow-hidden border-2 border-transparent transition-all duration-300 group-hover:border-primary/50 group-hover:shadow-xl group-hover:shadow-primary/10 group-hover:scale-105">
                                                                <Image
                                                                    src={getPanelUrl(panel)}
                                                                    alt={`Panel ${index + 1}`}
                                                                    fill
                                                                    className="object-cover"
                                                                    sizes="144px"
                                                                />

                                                                {/* Gradient overlay */}
                                                                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

                                                                {/* Frame number */}
                                                                <div className="absolute top-1.5 left-1.5 h-6 w-6 rounded-md bg-black/60 backdrop-blur-sm text-white text-xs flex items-center justify-center font-mono">
                                                                    {index + 1}
                                                                </div>

                                                                {/* Media indicators */}
                                                                <div className="absolute top-1.5 right-1.5 flex gap-1">
                                                                    {panel.audioUrl && (
                                                                        <div className="h-5 w-5 rounded-full bg-purple-500/80 backdrop-blur-sm flex items-center justify-center">
                                                                            <Music className="h-2.5 w-2.5 text-white" />
                                                                        </div>
                                                                    )}
                                                                    {panel.videoUrl && (
                                                                        <div className="h-5 w-5 rounded-full bg-red-500/80 backdrop-blur-sm flex items-center justify-center">
                                                                            <Video className="h-2.5 w-2.5 text-white" />
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                {/* Dialogue preview */}
                                                                {panel.dialogue && (
                                                                    <div className="absolute bottom-1.5 left-1.5 right-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                                                        <div className="bg-white/95 backdrop-blur-sm text-black text-[10px] px-2 py-1 rounded-md line-clamp-2 text-center font-medium">
                                                                            {panel.dialogue}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>

                                                {/* Scroll hint */}
                                                <div className="px-4 pb-3">
                                                    <p className="text-[10px] text-muted-foreground/60 text-center">
                                                        ← 滚轮横向滑动 →
                                                    </p>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    ) : (
                                        <Card className="border-dashed border-2">
                                            <CardContent className="py-20 text-center">
                                                <div className="h-16 w-16 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4">
                                                    <FileImage className="h-8 w-8 text-muted-foreground/50" />
                                                </div>
                                                <h3 className="text-lg font-semibold mb-2">暂无分镜</h3>
                                                <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                                                    请先完成漫画生成后再进行导出
                                                </p>
                                            </CardContent>
                                        </Card>
                                    )}

                                    {/* Quick Stats */}
                                    {panels.length > 0 && (
                                        <div className="grid grid-cols-4 gap-3">
                                            {[
                                                { icon: Images, label: "总分镜", value: panels.length, color: "text-primary" },
                                                { icon: FileImage, label: "有对话", value: panelsWithDialogue, color: "text-blue-500" },
                                                { icon: Headphones, label: "有配音", value: panelsWithAudio, color: "text-purple-500" },
                                                { icon: Film, label: "有视频", value: panelsWithVideo, color: "text-red-500" },
                                            ].map((stat) => (
                                                <div key={stat.label} className="flex items-center gap-3 p-3 rounded-xl bg-card/50 border">
                                                    <stat.icon className={cn("h-4 w-4", stat.color)} />
                                                    <div>
                                                        <p className="text-lg font-bold leading-none">{stat.value}</p>
                                                        <p className="text-[10px] text-muted-foreground">{stat.label}</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Right Column - Export Options */}
                                <div className="lg:col-span-2 space-y-6">
                                    {/* Settings Card */}
                                    <Card className="border-0 shadow-xl shadow-black/5 overflow-hidden">
                                        <div className="p-4 border-b bg-muted/20">
                                            <div className="flex items-center gap-2">
                                                <Settings2 className="h-4 w-4 text-muted-foreground" />
                                                <h3 className="font-semibold text-sm">导出设置</h3>
                                            </div>
                                        </div>
                                        <CardContent className="p-4 space-y-4">
                                            {/* Version Toggle */}
                                            {isActionMode && (
                                                <div>
                                                    <label className="text-xs font-medium text-muted-foreground mb-2 block">版本</label>
                                                    <div className="flex bg-muted/50 rounded-lg p-1">
                                                        {[
                                                            { key: "comic", label: "含字幕" },
                                                            { key: "clean", label: "纯净版" }
                                                        ].map((opt) => (
                                                            <button
                                                                key={opt.key}
                                                                onClick={() => setSelectedVersion(opt.key as "comic" | "clean")}
                                                                className={cn(
                                                                    "flex-1 px-3 py-2 text-xs font-medium rounded-md transition-all flex items-center justify-center gap-1.5",
                                                                    selectedVersion === opt.key
                                                                        ? "bg-background shadow-sm text-foreground"
                                                                        : "text-muted-foreground hover:text-foreground"
                                                                )}
                                                            >
                                                                {selectedVersion === opt.key && <Check className="h-3 w-3" />}
                                                                {opt.label}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Resolution */}
                                            <div>
                                                <label className="text-xs font-medium text-muted-foreground mb-2 block">分辨率</label>
                                                <select
                                                    value={selectedResolution}
                                                    onChange={(e) => setSelectedResolution(e.target.value as AspectRatioValue)}
                                                    className="w-full bg-muted/50 border-0 rounded-lg py-2.5 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                                >
                                                    {ASPECT_RATIOS.map((ratio) => (
                                                        <option key={ratio.value} value={ratio.value}>
                                                            {ratio.label} · {ratio.width}×{ratio.height}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </CardContent>
                                    </Card>

                                    {/* Export Categories */}
                                    <Card className="border-0 shadow-xl shadow-black/5 overflow-hidden">
                                        {/* Category Tabs */}
                                        <div className="flex border-b">
                                            {categories.map((cat) => (
                                                <button
                                                    key={cat.key}
                                                    onClick={() => setActiveCategory(cat.key)}
                                                    className={cn(
                                                        "flex-1 px-4 py-3 text-sm font-medium transition-all relative",
                                                        "flex items-center justify-center gap-2",
                                                        activeCategory === cat.key
                                                            ? "text-foreground"
                                                            : "text-muted-foreground hover:text-foreground"
                                                    )}
                                                >
                                                    <cat.icon className="h-4 w-4" />
                                                    <span>{cat.label}</span>
                                                    {cat.count !== undefined && cat.count > 0 && (
                                                        <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded-full">
                                                            {cat.count}
                                                        </span>
                                                    )}
                                                    {activeCategory === cat.key && (
                                                        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
                                                    )}
                                                </button>
                                            ))}
                                        </div>

                                        {/* Export Options */}
                                        <CardContent className="p-4 space-y-3">
                                            {activeCategory === "images" && (
                                                <>
                                                    <ExportOption
                                                        icon={Package}
                                                        title="PNG 图包"
                                                        description="高清分镜图片打包下载"
                                                        format="png"
                                                        itemKey="png"
                                                        accent="green"
                                                    />
                                                    <ExportOption
                                                        icon={Smartphone}
                                                        title="Webtoon 预览"
                                                        description="在新窗口预览条漫效果"
                                                        format="webtoon"
                                                        itemKey="webtoon"
                                                        accent="blue"
                                                        isExternal
                                                    />
                                                </>
                                            )}

                                            {activeCategory === "audio" && (
                                                <>
                                                    <ExportOption
                                                        icon={Music}
                                                        title="音频合集"
                                                        description="所有旁白配音打包下载"
                                                        format="audio-zip"
                                                        itemKey="audio-zip"
                                                        accent="purple"
                                                        disabled={panelsWithAudio === 0}
                                                    />
                                                    {panelsWithAudio === 0 && (
                                                        <div className="text-center py-6 text-muted-foreground">
                                                            <Headphones className="h-8 w-8 mx-auto mb-2 opacity-30" />
                                                            <p className="text-sm">暂无配音内容</p>
                                                            <p className="text-xs">前往分镜页面生成旁白</p>
                                                        </div>
                                                    )}
                                                </>
                                            )}

                                            {activeCategory === "video" && (
                                                <>
                                                    {/* Video Preview Player */}
                                                    {project?.fullMovieUrl && (
                                                        <div className="mb-4 rounded-lg overflow-hidden bg-black">
                                                            <video
                                                                src={project.fullMovieUrl}
                                                                controls
                                                                className="w-full max-h-[200px]"
                                                                poster={panels[0] ? getPanelUrl(panels[0]) : undefined}
                                                            >
                                                                Your browser does not support the video tag.
                                                            </video>
                                                            <div className="flex items-center justify-between px-3 py-2 bg-gradient-to-r from-green-500/10 to-emerald-500/10">
                                                                <div className="flex items-center gap-2">
                                                                    <Check className="h-4 w-4 text-green-500" />
                                                                    <span className="text-xs text-green-600 dark:text-green-400 font-medium">完整影片已生成</span>
                                                                </div>
                                                                <span className="text-xs text-muted-foreground">{panelsWithVideo} 帧</span>
                                                            </div>
                                                        </div>
                                                    )}

                                                    <ExportOption
                                                        icon={Video}
                                                        title="视频切片"
                                                        description="分镜动效视频分别下载"
                                                        format="video-zip"
                                                        itemKey="video-zip"
                                                        accent="orange"
                                                        disabled={panelsWithVideo === 0}
                                                    />

                                                    {project?.fullMovieUrl ? (
                                                        <button
                                                            onClick={() => {
                                                                if (project.fullMovieUrl) {
                                                                    window.location.href = project.fullMovieUrl;
                                                                    toastRef.current.success("下载已开始");
                                                                }
                                                            }}
                                                            className={cn(
                                                                "w-full p-4 rounded-xl border transition-all text-left",
                                                                "hover:border-red-500/50 hover:bg-red-500/5",
                                                                "group relative"
                                                            )}
                                                        >
                                                            <div className="flex items-start gap-4">
                                                                <div className={cn(
                                                                    "h-10 w-10 rounded-lg flex items-center justify-center flex-shrink-0",
                                                                    "bg-red-500/10 text-red-500"
                                                                )}>
                                                                    <Clapperboard className="h-5 w-5" />
                                                                </div>
                                                                <div className="flex-1 min-w-0">
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="font-medium">完整影片</span>
                                                                        <Badge variant="default" className="text-[10px] bg-green-500">已生成</Badge>
                                                                    </div>
                                                                    <p className="text-xs text-muted-foreground mt-0.5">点击直接下载</p>
                                                                </div>
                                                                <Download className="h-4 w-4 text-muted-foreground group-hover:text-red-500 transition-colors" />
                                                            </div>
                                                        </button>
                                                    ) : (
                                                        <ExportOption
                                                            icon={Clapperboard}
                                                            title="完整影片"
                                                            description="没有预生成的影片，点击实时拼接"
                                                            format="video-full"
                                                            itemKey="video-full"
                                                            accent="red"
                                                            badge="推荐"
                                                            disabled={panelsWithVideo === 0}
                                                        />
                                                    )}

                                                    {panelsWithVideo === 0 && (
                                                        <div className="text-center py-6 text-muted-foreground">
                                                            <Film className="h-8 w-8 mx-auto mb-2 opacity-30" />
                                                            <p className="text-sm">暂无视频内容</p>
                                                            <p className="text-xs">前往分镜页面生成动效</p>
                                                        </div>
                                                    )}
                                                </>
                                            )}
                                        </CardContent>
                                    </Card>

                                    {/* Pro Tip */}
                                    <div className="p-4 rounded-xl bg-gradient-to-br from-primary/5 via-accent/5 to-primary/5 border border-primary/10">
                                        <div className="flex items-start gap-3">
                                            <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                                                <Sparkles className="h-4 w-4 text-primary" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium">专业提示</p>
                                                <p className="text-xs text-muted-foreground mt-1">
                                                    先在分镜页面为每帧生成配音和动效，然后导出「完整影片」即可获得带旁白的动态漫画！
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </PageContainer>
                    </div>
                </main>
            </div>

            {/* Lightbox Modal */}
            {expandedImage && (
                <div
                    className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center"
                    onClick={() => setExpandedImage(null)}
                >
                    <div className="relative max-w-5xl max-h-full p-4">
                        {/* Close button */}
                        <button
                            onClick={() => setExpandedImage(null)}
                            className="absolute top-6 right-6 z-10 h-10 w-10 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
                        >
                            <X className="h-5 w-5 text-white" />
                        </button>

                        {/* Panel counter */}
                        <div className="absolute top-6 left-6 z-10 bg-white/10 backdrop-blur-sm text-white px-4 py-2 rounded-full text-sm font-medium font-mono">
                            {expandedIndex + 1} / {panels.length}
                        </div>

                        {/* Image */}
                        <img
                            src={expandedImage}
                            alt={`Panel ${expandedIndex + 1}`}
                            className="max-w-full max-h-[85vh] object-contain rounded-2xl mx-auto shadow-2xl"
                            onClick={(e) => e.stopPropagation()}
                        />

                        {/* Dialogue */}
                        {panels[expandedIndex]?.dialogue && (
                            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-sm text-black px-6 py-3 rounded-full text-sm font-medium max-w-[80%] text-center shadow-2xl">
                                {panels[expandedIndex].dialogue}
                            </div>
                        )}

                        {/* Navigation */}
                        {panels.length > 1 && (
                            <>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        showPrevImage();
                                    }}
                                    className="absolute left-6 top-1/2 -translate-y-1/2 h-14 w-14 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
                                >
                                    <ChevronLeft className="h-7 w-7 text-white" />
                                </button>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        showNextImage();
                                    }}
                                    className="absolute right-6 top-1/2 -translate-y-1/2 h-14 w-14 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
                                >
                                    <ChevronRight className="h-7 w-7 text-white" />
                                </button>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
