"use client";

import { useState, useEffect, useRef, useCallback, use } from "react";
import Image from "next/image";
import { Card, CardContent, Badge, ToastContainer, useToast } from "@/components/ui";
import { Header, Sidebar, PageContainer } from "@/components/layout";
import {
    Loader2, Download, FileImage, Package, Smartphone, ExternalLink,
    X, ChevronLeft, ChevronRight, Music, Video, Clapperboard,
    Images, Film, Headphones, Play, Check, FileText, AlertCircle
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

export default function ExportPage({ params }: ExportPageProps) {
    const { id: projectId } = use(params);
    const [isLoading, setIsLoading] = useState(true);
    const [project, setProject] = useState<Project | null>(null);
    const [panels, setPanels] = useState<Panel[]>([]);
    const [selectedVersion, setSelectedVersion] = useState<"comic" | "clean">("clean");
    const [selectedResolution, setSelectedResolution] = useState<AspectRatioValue>("16:9");
    const [expandedImage, setExpandedImage] = useState<string | null>(null);
    const [expandedIndex, setExpandedIndex] = useState<number>(0);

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

    // Resource Card Component
    const ResourceCard = ({
        icon: Icon,
        title,
        count,
        total,
        color,
        children,
        isEmpty = false
    }: {
        icon: React.ElementType;
        title: string;
        count: number;
        total?: number;
        color: string;
        children: React.ReactNode;
        isEmpty?: boolean;
    }) => (
        <Card className={cn(
            "border-0 shadow-lg shadow-black/5 overflow-hidden transition-all duration-300",
            "hover:shadow-xl hover:shadow-black/10 hover:-translate-y-1"
        )}>
            <div className={cn("p-4 border-b", color.replace("text-", "bg-").replace("500", "500/10"))}>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center", color.replace("text-", "bg-").replace("500", "500/20"))}>
                            <Icon className={cn("h-5 w-5", color)} />
                        </div>
                        <div>
                            <h3 className="font-semibold">{title}</h3>
                            <p className="text-xs text-muted-foreground">
                                {total !== undefined ? `${count}/${total} 已生成` : `${count} 个资源`}
                            </p>
                        </div>
                    </div>
                    {count > 0 ? (
                        <div className="h-8 w-8 rounded-full bg-green-500/20 flex items-center justify-center">
                            <Check className="h-4 w-4 text-green-500" />
                        </div>
                    ) : (
                        <div className="h-8 w-8 rounded-full bg-muted/50 flex items-center justify-center">
                            <AlertCircle className="h-4 w-4 text-muted-foreground" />
                        </div>
                    )}
                </div>
            </div>
            <CardContent className={cn("p-4 space-y-2", isEmpty && "flex flex-col items-center justify-center py-8")}>
                {children}
            </CardContent>
        </Card>
    );

    // Export Button Component
    const ExportButton = ({
        icon: Icon,
        label,
        format,
        itemKey,
        disabled = false,
        isExternal = false,
        variant = "default"
    }: {
        icon: React.ElementType;
        label: string;
        format: string;
        itemKey: string;
        disabled?: boolean;
        isExternal?: boolean;
        variant?: "default" | "primary";
    }) => {
        const isExporting = exportingItem === itemKey;
        return (
            <button
                onClick={() => handleExport(format, itemKey)}
                disabled={isExporting || disabled}
                className={cn(
                    "w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all text-sm font-medium",
                    disabled && "opacity-50 cursor-not-allowed",
                    variant === "primary"
                        ? "bg-primary text-primary-foreground hover:bg-primary/90"
                        : "bg-muted/50 hover:bg-muted text-foreground"
                )}
            >
                {isExporting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                    <Icon className="h-4 w-4" />
                )}
                <span className="flex-1 text-left">{label}</span>
                {isExternal ? (
                    <ExternalLink className="h-3.5 w-3.5 opacity-50" />
                ) : (
                    <Download className="h-3.5 w-3.5 opacity-50" />
                )}
            </button>
        );
    };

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
                                        <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-primary/20 via-accent/20 to-primary/10 flex items-center justify-center shadow-lg shadow-primary/10">
                                            <Download className="h-6 w-6 text-primary" />
                                        </div>
                                        <div>
                                            <h1 className="text-2xl font-bold tracking-tight">导出中心</h1>
                                            <p className="text-sm text-muted-foreground">
                                                {panels.length} 帧分镜 · {panelsWithAudio} 条配音 · {panelsWithVideo} 个视频
                                            </p>
                                        </div>
                                    </div>

                                    {/* Settings */}
                                    <div className="flex items-center gap-3">
                                        {isActionMode && (
                                            <div className="flex bg-muted/50 rounded-lg p-1">
                                                {[
                                                    { key: "clean", label: "纯净版" },
                                                    { key: "comic", label: "含字幕" }
                                                ].map((opt) => (
                                                    <button
                                                        key={opt.key}
                                                        onClick={() => setSelectedVersion(opt.key as "comic" | "clean")}
                                                        className={cn(
                                                            "px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                                                            selectedVersion === opt.key
                                                                ? "bg-background shadow-sm text-foreground"
                                                                : "text-muted-foreground hover:text-foreground"
                                                        )}
                                                    >
                                                        {opt.label}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                        <select
                                            value={selectedResolution}
                                            onChange={(e) => setSelectedResolution(e.target.value as AspectRatioValue)}
                                            className="bg-muted/50 border-0 rounded-lg py-2 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-primary"
                                        >
                                            {ASPECT_RATIOS.map((ratio) => (
                                                <option key={ratio.value} value={ratio.value}>
                                                    {ratio.label} · {ratio.width}×{ratio.height}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* Hero: Full Movie Section */}
                            {(project?.fullMovieUrl || panelsWithVideo > 0) && (
                                <Card className="mb-6 border-0 shadow-xl shadow-black/5 overflow-hidden bg-gradient-to-br from-slate-900 to-slate-800">
                                    <div className="grid md:grid-cols-5 gap-0">
                                        {/* Video Player */}
                                        <div className="md:col-span-3 bg-black flex items-center justify-center min-h-[280px]">
                                            {project?.fullMovieUrl ? (
                                                <video
                                                    src={project.fullMovieUrl}
                                                    controls
                                                    className="w-full h-full max-h-[300px] object-contain"
                                                    poster={panels[0] ? getPanelUrl(panels[0]) : undefined}
                                                />
                                            ) : (
                                                <div className="text-center p-8">
                                                    <div className="h-16 w-16 rounded-2xl bg-white/10 flex items-center justify-center mx-auto mb-4">
                                                        <Film className="h-8 w-8 text-white/50" />
                                                    </div>
                                                    <p className="text-white/70 text-sm">影片待生成</p>
                                                    <p className="text-white/40 text-xs mt-1">请在分镜页面生成视频后合成</p>
                                                </div>
                                            )}
                                        </div>

                                        {/* Download Panel */}
                                        <div className="md:col-span-2 p-6 flex flex-col justify-center">
                                            <div className="flex items-center gap-3 mb-4">
                                                <Clapperboard className="h-6 w-6 text-white" />
                                                <div>
                                                    <h2 className="text-lg font-bold text-white">完整影片</h2>
                                                    <p className="text-sm text-white/60">{panelsWithVideo} 个片段 · 带配音</p>
                                                </div>
                                            </div>

                                            {project?.fullMovieUrl ? (
                                                <div className="space-y-3">
                                                    <button
                                                        onClick={() => {
                                                            if (project.fullMovieUrl) {
                                                                window.location.href = project.fullMovieUrl;
                                                                toastRef.current.success("下载已开始");
                                                            }
                                                        }}
                                                        className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-white text-slate-900 rounded-xl font-semibold hover:bg-white/90 transition-all"
                                                    >
                                                        <Download className="h-5 w-5" />
                                                        下载 MP4 影片
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            // Download SRT subtitle
                                                            const srtUrl = project.fullMovieUrl?.replace('_full_movie.mp4', '_subtitles.srt');
                                                            if (srtUrl) {
                                                                window.location.href = srtUrl;
                                                                toastRef.current.success("字幕下载已开始");
                                                            }
                                                        }}
                                                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-white/10 text-white rounded-xl font-medium hover:bg-white/20 transition-all text-sm"
                                                    >
                                                        <FileText className="h-4 w-4" />
                                                        下载 SRT 字幕
                                                    </button>
                                                    <div className="flex items-center justify-center gap-2 text-green-400 text-xs mt-2">
                                                        <Check className="h-3.5 w-3.5" />
                                                        影片已就绪
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="space-y-3">
                                                    <ExportButton
                                                        icon={Play}
                                                        label="实时合成并下载"
                                                        format="video-full"
                                                        itemKey="video-full"
                                                        disabled={panelsWithVideo === 0}
                                                        variant="primary"
                                                    />
                                                    <p className="text-white/40 text-xs text-center">
                                                        首次导出需要合成，请稍候
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </Card>
                            )}

                            {/* Resource Cards Grid */}
                            <div className="grid md:grid-cols-3 gap-4 mb-6">
                                {/* Images Card */}
                                <ResourceCard
                                    icon={Images}
                                    title="图片资源"
                                    count={panels.length}
                                    color="text-blue-500"
                                >
                                    <ExportButton
                                        icon={Package}
                                        label="下载 PNG 图包"
                                        format="png"
                                        itemKey="png"
                                        disabled={panels.length === 0}
                                    />
                                    <ExportButton
                                        icon={Smartphone}
                                        label="Webtoon 预览"
                                        format="webtoon"
                                        itemKey="webtoon"
                                        disabled={panels.length === 0}
                                        isExternal
                                    />
                                </ResourceCard>

                                {/* Audio Card */}
                                <ResourceCard
                                    icon={Headphones}
                                    title="音频资源"
                                    count={panelsWithAudio}
                                    total={panels.length}
                                    color="text-purple-500"
                                    isEmpty={panelsWithAudio === 0}
                                >
                                    {panelsWithAudio > 0 ? (
                                        <ExportButton
                                            icon={Music}
                                            label="下载音频合集"
                                            format="audio-zip"
                                            itemKey="audio-zip"
                                        />
                                    ) : (
                                        <>
                                            <Headphones className="h-10 w-10 text-muted-foreground/30 mb-2" />
                                            <p className="text-sm text-muted-foreground">暂无配音</p>
                                            <p className="text-xs text-muted-foreground/60">前往分镜页面生成旁白</p>
                                        </>
                                    )}
                                </ResourceCard>

                                {/* Video Card */}
                                <ResourceCard
                                    icon={Film}
                                    title="视频资源"
                                    count={panelsWithVideo}
                                    total={panels.length}
                                    color="text-red-500"
                                    isEmpty={panelsWithVideo === 0}
                                >
                                    {panelsWithVideo > 0 ? (
                                        <ExportButton
                                            icon={Video}
                                            label="下载视频切片"
                                            format="video-zip"
                                            itemKey="video-zip"
                                        />
                                    ) : (
                                        <>
                                            <Film className="h-10 w-10 text-muted-foreground/30 mb-2" />
                                            <p className="text-sm text-muted-foreground">暂无动效</p>
                                            <p className="text-xs text-muted-foreground/60">前往分镜页面生成视频</p>
                                        </>
                                    )}
                                </ResourceCard>
                            </div>

                            {/* Preview Strip */}
                            {panels.length > 0 && (
                                <Card className="border-0 shadow-lg shadow-black/5 overflow-hidden">
                                    <div className="p-3 border-b bg-muted/20 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <FileImage className="h-4 w-4 text-muted-foreground" />
                                            <span className="text-sm font-medium">分镜预览</span>
                                        </div>
                                        <Badge variant="secondary" className="font-mono text-xs">
                                            {panels.length} 帧
                                        </Badge>
                                    </div>
                                    <div
                                        ref={scrollContainerRef}
                                        className="flex gap-2 p-3 overflow-x-auto scrollbar-thin scrollbar-thumb-muted-foreground/20"
                                        style={{ scrollBehavior: "smooth" }}
                                    >
                                        {panels.map((panel, index) => (
                                            <div
                                                key={panel.id}
                                                className="relative flex-shrink-0 group cursor-pointer"
                                                onClick={() => openLightbox(index)}
                                            >
                                                <div className="relative w-20 aspect-[3/4] rounded-lg overflow-hidden border-2 border-transparent transition-all group-hover:border-primary/50 group-hover:scale-105">
                                                    <Image
                                                        src={getPanelUrl(panel)}
                                                        alt={`Panel ${index + 1}`}
                                                        fill
                                                        className="object-cover"
                                                        sizes="80px"
                                                    />
                                                    <div className="absolute bottom-1 left-1 h-5 w-5 rounded bg-black/60 text-white text-[10px] flex items-center justify-center font-mono">
                                                        {index + 1}
                                                    </div>
                                                    {/* Media indicators */}
                                                    <div className="absolute top-1 right-1 flex gap-0.5">
                                                        {panel.audioUrl && (
                                                            <div className="h-4 w-4 rounded-full bg-purple-500/80 flex items-center justify-center">
                                                                <Music className="h-2 w-2 text-white" />
                                                            </div>
                                                        )}
                                                        {panel.videoUrl && (
                                                            <div className="h-4 w-4 rounded-full bg-red-500/80 flex items-center justify-center">
                                                                <Video className="h-2 w-2 text-white" />
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </Card>
                            )}

                            {/* Empty State */}
                            {panels.length === 0 && (
                                <Card className="border-dashed border-2 py-16">
                                    <CardContent className="text-center">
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
                        <button
                            onClick={() => setExpandedImage(null)}
                            className="absolute top-6 right-6 z-10 h-10 w-10 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
                        >
                            <X className="h-5 w-5 text-white" />
                        </button>

                        <div className="absolute top-6 left-6 z-10 bg-white/10 backdrop-blur-sm text-white px-4 py-2 rounded-full text-sm font-medium font-mono">
                            {expandedIndex + 1} / {panels.length}
                        </div>

                        <img
                            src={expandedImage}
                            alt={`Panel ${expandedIndex + 1}`}
                            className="max-w-full max-h-[85vh] object-contain rounded-2xl mx-auto shadow-2xl"
                            onClick={(e) => e.stopPropagation()}
                        />

                        {panels[expandedIndex]?.dialogue && (
                            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-sm text-black px-6 py-3 rounded-full text-sm font-medium max-w-[80%] text-center shadow-2xl">
                                {panels[expandedIndex].dialogue}
                            </div>
                        )}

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
