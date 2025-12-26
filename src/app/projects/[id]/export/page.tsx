"use client";

import { useState, useEffect, useRef, useCallback, use } from "react";
import Link from "next/link";
import { Button, Card, CardContent, Badge, ToastContainer, useToast } from "@/components/ui";
import { Header, Sidebar, PageContainer } from "@/components/layout";
import { Loader2, Download, FileImage, Package, Smartphone, ExternalLink, X, ChevronLeft, ChevronRight } from "lucide-react";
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
    dialogue?: string | null;
}

interface Project {
    name: string;
    status: string;
    comicMode?: string;
    panels?: Panel[];
}

export default function ExportPage({ params }: ExportPageProps) {
    const { id: projectId } = use(params);
    const [isLoading, setIsLoading] = useState(true);
    const [project, setProject] = useState<Project | null>(null);
    const [panels, setPanels] = useState<Panel[]>([]);
    const [selectedVersion, setSelectedVersion] = useState<"comic" | "clean">("clean");
    const [isExportingPng, setIsExportingPng] = useState(false);
    const [isExportingWebtoon, setIsExportingWebtoon] = useState(false);
    const [selectedResolution, setSelectedResolution] = useState<AspectRatioValue>("16:9");
    const [expandedImage, setExpandedImage] = useState<string | null>(null);
    const [expandedIndex, setExpandedIndex] = useState<number>(0);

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

    // Export handlers
    async function handlePngExport() {
        if (panels.length === 0) {
            toastRef.current.error("没有可导出的分镜");
            return;
        }

        setIsExportingPng(true);

        try {
            const resolution = ASPECT_RATIOS.find(r => r.value === selectedResolution) || ASPECT_RATIOS[0];

            const res = await fetch(`/api/projects/${projectId}/export`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    format: "png",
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
                // Use direct navigation for more reliable download
                window.location.href = result.exportUrl;
            }

            // Delay success toast to let download start
            setTimeout(() => {
                toastRef.current.success(`下载已开始！共 ${result.panelCount} 个分镜`);
            }, 500);
        } catch {
            toastRef.current.error("导出过程中出现错误");
        } finally {
            setIsExportingPng(false);
        }
    }

    async function handleWebtoonExport() {
        if (panels.length === 0) {
            toastRef.current.error("没有可导出的分镜");
            return;
        }

        setIsExportingWebtoon(true);

        try {
            const res = await fetch(`/api/projects/${projectId}/export`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ format: "webtoon", version: selectedVersion }),
            });

            if (!res.ok) {
                const errorData = await res.json();
                toastRef.current.error(`导出失败: ${errorData.error || "未知错误"}`);
                return;
            }

            const result = await res.json();

            if (result.exportUrl) {
                window.open(result.exportUrl, "_blank");
            }

            toastRef.current.success("已在新窗口打开预览");
        } catch {
            toastRef.current.error("导出过程中出现错误");
        } finally {
            setIsExportingWebtoon(false);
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
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    const isActionMode = project?.comicMode === "action";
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
                            {/* Header */}
                            <div className="mb-6">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                                        <Download className="h-5 w-5 text-primary" />
                                    </div>
                                    <div>
                                        <h1 className="text-2xl font-bold tracking-tight">导出漫画</h1>
                                        <p className="text-sm text-muted-foreground">预览并导出你的漫画作品</p>
                                    </div>
                                </div>
                            </div>

                            {/* Comic Strip Preview */}
                            {panels.length > 0 ? (
                                <Card className="mb-6 overflow-hidden">
                                    <CardContent className="p-0">
                                        <div className="p-4 border-b bg-muted/30">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <FileImage className="h-4 w-4 text-muted-foreground" />
                                                    <span className="text-sm font-medium">漫画预览</span>
                                                </div>
                                                <Badge variant="secondary">
                                                    {panels.length} 个分镜
                                                </Badge>
                                            </div>
                                        </div>

                                        {/* Horizontal Scrolling Comic Strip */}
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
                                                    <div className="relative w-48 aspect-[3/4] rounded-lg overflow-hidden border shadow-sm transition-all duration-200 group-hover:shadow-lg group-hover:scale-[1.02] group-hover:border-primary/50">
                                                        <img
                                                            src={getPanelUrl(panel)}
                                                            alt={`Panel ${index + 1}`}
                                                            className="w-full h-full object-cover"
                                                        />
                                                        {/* Overlay on hover */}
                                                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

                                                        {/* Panel number */}
                                                        <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm text-white text-xs px-2 py-1 rounded-md font-medium">
                                                            {index + 1}
                                                        </div>

                                                        {/* Dialogue preview on hover */}
                                                        {panel.dialogue && (
                                                            <div className="absolute bottom-2 left-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                                <div className="bg-white/95 backdrop-blur-sm text-black text-xs px-2 py-1.5 rounded-md line-clamp-2 text-center font-medium">
                                                                    {panel.dialogue}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="px-4 pb-4">
                                            <p className="text-xs text-muted-foreground text-center">
                                                使用鼠标滚轮横向滚动 · 点击放大查看
                                            </p>
                                        </div>
                                    </CardContent>
                                </Card>
                            ) : (
                                <Card className="mb-6">
                                    <CardContent className="py-16 text-center">
                                        <FileImage className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                                        <h3 className="text-lg font-medium mb-2">暂无分镜</h3>
                                        <p className="text-sm text-muted-foreground">
                                            请先完成漫画生成后再导出
                                        </p>
                                    </CardContent>
                                </Card>
                            )}

                            {/* Export Actions */}
                            <Card>
                                <CardContent className="p-6">
                                    {/* Export Options */}
                                    <div className="space-y-4 mb-6 pb-6 border-b">
                                        {isActionMode && (
                                            <div>
                                                <div className="flex items-center justify-between mb-2">
                                                    <div>
                                                        <h3 className="text-sm font-medium mb-1">导出版本</h3>
                                                        <p className="text-xs text-muted-foreground">
                                                            选择包含或不包含字幕的版本
                                                        </p>
                                                    </div>
                                                    <div className="flex bg-muted rounded-lg p-1">
                                                        <button
                                                            onClick={() => setSelectedVersion("comic")}
                                                            className={cn(
                                                                "px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                                                                selectedVersion === "comic"
                                                                    ? "bg-background shadow-sm text-foreground"
                                                                    : "text-muted-foreground hover:text-foreground"
                                                            )}
                                                        >
                                                            有字幕
                                                        </button>
                                                        <button
                                                            onClick={() => setSelectedVersion("clean")}
                                                            className={cn(
                                                                "px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                                                                selectedVersion === "clean"
                                                                    ? "bg-background shadow-sm text-foreground"
                                                                    : "text-muted-foreground hover:text-foreground"
                                                            )}
                                                        >
                                                            无字幕
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        <div>
                                            <label className="text-sm font-medium mb-2 block">图片尺寸</label>
                                            <select
                                                value={selectedResolution}
                                                onChange={(e) => setSelectedResolution(e.target.value as AspectRatioValue)}
                                                className="w-full bg-background border border-input rounded-lg py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                            >
                                                {ASPECT_RATIOS.map((ratio) => (
                                                    <option key={ratio.value} value={ratio.value}>
                                                        {ratio.label} ({ratio.width}x{ratio.height})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    {/* Export Buttons */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {/* PNG Download */}
                                        <button
                                            onClick={handlePngExport}
                                            disabled={isExportingPng || panels.length === 0}
                                            className={cn(
                                                "relative group p-6 rounded-xl border-2 border-dashed transition-all duration-200",
                                                "hover:border-primary hover:bg-primary/5",
                                                "focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2",
                                                "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-border disabled:hover:bg-transparent"
                                            )}
                                        >
                                            <div className="flex flex-col items-center gap-3">
                                                <div className="h-14 w-14 rounded-xl bg-gradient-to-br from-green-500/20 to-emerald-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                                                    {isExportingPng ? (
                                                        <Loader2 className="h-7 w-7 text-green-600 animate-spin" />
                                                    ) : (
                                                        <Package className="h-7 w-7 text-green-600" />
                                                    )}
                                                </div>
                                                <div className="text-center">
                                                    <h3 className="font-semibold text-lg mb-1">PNG 打包下载</h3>
                                                    <p className="text-sm text-muted-foreground">
                                                        打包所有分镜为 ZIP 文件
                                                    </p>
                                                </div>
                                            </div>
                                        </button>

                                        {/* Webtoon Preview */}
                                        <button
                                            onClick={handleWebtoonExport}
                                            disabled={isExportingWebtoon || panels.length === 0}
                                            className={cn(
                                                "relative group p-6 rounded-xl border-2 border-dashed transition-all duration-200",
                                                "hover:border-primary hover:bg-primary/5",
                                                "focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2",
                                                "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-border disabled:hover:bg-transparent"
                                            )}
                                        >
                                            <div className="flex flex-col items-center gap-3">
                                                <div className="h-14 w-14 rounded-xl bg-gradient-to-br from-blue-500/20 to-indigo-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                                                    {isExportingWebtoon ? (
                                                        <Loader2 className="h-7 w-7 text-blue-600 animate-spin" />
                                                    ) : (
                                                        <Smartphone className="h-7 w-7 text-blue-600" />
                                                    )}
                                                </div>
                                                <div className="text-center">
                                                    <h3 className="font-semibold text-lg mb-1">Webtoon 预览</h3>
                                                    <p className="text-sm text-muted-foreground">
                                                        在新窗口预览纵向条漫
                                                    </p>
                                                </div>
                                                <ExternalLink className="absolute top-3 right-3 h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                                            </div>
                                        </button>
                                    </div>

                                    {/* Stats Footer */}
                                    {panels.length > 0 && (
                                        <div className="mt-6 pt-6 border-t flex items-center justify-center gap-6 text-sm text-muted-foreground">
                                            <div className="flex items-center gap-2">
                                                <FileImage className="h-4 w-4" />
                                                <span>{panels.length} 个分镜</span>
                                            </div>
                                            <div className="h-4 w-px bg-border" />
                                            <div className="flex items-center gap-2">
                                                <span>{panels.filter(p => p.dialogue).length} 包含对话</span>
                                            </div>
                                            {isActionMode && (
                                                <>
                                                    <div className="h-4 w-px bg-border" />
                                                    <div className="flex items-center gap-2">
                                                        <Badge variant="outline" className="text-xs">
                                                            {selectedVersion === "comic" ? "有字幕版" : "无字幕版"}
                                                        </Badge>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </PageContainer>
                    </div>
                </main>
            </div>

            {/* Lightbox Modal */}
            {expandedImage && (
                <div
                    className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center"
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
                        <div className="absolute top-6 left-6 z-10 bg-white/10 backdrop-blur-sm text-white px-3 py-1.5 rounded-full text-sm font-medium">
                            {expandedIndex + 1} / {panels.length}
                        </div>

                        {/* Image */}
                        <img
                            src={expandedImage}
                            alt={`Panel ${expandedIndex + 1}`}
                            className="max-w-full max-h-[85vh] object-contain rounded-lg mx-auto"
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
                                    className="absolute left-6 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
                                >
                                    <ChevronLeft className="h-6 w-6 text-white" />
                                </button>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        showNextImage();
                                    }}
                                    className="absolute right-6 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
                                >
                                    <ChevronRight className="h-6 w-6 text-white" />
                                </button>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
