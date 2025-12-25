"use client";

import { useState, useEffect, useRef, use } from "react";
import { Button, Card, CardHeader, CardTitle, CardContent, Badge, ToastContainer, useToast } from "@/components/ui";
import { Header, Sidebar, PageContainer } from "@/components/layout";
import { Download, Loader2, FileImage, FileText, Smartphone, Maximize2, ChevronLeft, ChevronRight, X, Type } from "lucide-react";
import { EXPORT_FORMATS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { getEntityNavigationSteps } from "@/lib/navigation";

interface ExportPageProps {
    params: Promise<{ id: string }>;
}

export default function ExportPage({ params }: ExportPageProps) {
    const { id: projectId } = use(params);
    const [isLoading, setIsLoading] = useState(true);
    const [project, setProject] = useState<any>(null);
    const [panels, setPanels] = useState<any[]>([]);
    const [selectedFormat, setSelectedFormat] = useState<string>("webtoon");
    const [selectedVersion, setSelectedVersion] = useState<"comic" | "clean">("comic"); // "comic" = with subtitles, "clean" = without
    const [selectedSubtitleFormat, setSelectedSubtitleFormat] = useState<"png" | "json" | "svg">("png"); // For subtitle layer export
    const [isExporting, setIsExporting] = useState(false);
    const [isExportingSubtitles, setIsExportingSubtitles] = useState(false);
    const [subtitleExportProgress, setSubtitleExportProgress] = useState({ current: 0, total: 0 });
    const [expandedImage, setExpandedImage] = useState<string | null>(null);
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
                setPanels(data.panels?.filter((p: any) => p.imageUrl) || []);
            } catch (err) {
                toastRef.current.error("加载项目失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId]);

    async function handleExport() {
        if (panels.length === 0) {
            toastRef.current.error("没有可导出的分镜，请先完成漫画生成");
            return;
        }

        setIsExporting(true);

        try {
            const res = await fetch(`/api/projects/${projectId}/export`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ format: selectedFormat, version: selectedVersion }),
            });

            if (!res.ok) {
                const errorData = await res.json();
                toastRef.current.error(`导出失败: ${errorData.error || "未知错误"}`);
                return;
            }

            const result = await res.json();

            // Handle different export formats
            if (result.exportUrl) {
                // For all formats, open in new tab (PNG format shows download page)
                window.open(result.exportUrl, "_blank");
            }

            toastRef.current.success(`导出完成！共 ${result.panelCount} 个分镜`);
        } catch (err) {
            toastRef.current.error("导出过程中出现错误，请稍后重试");
        } finally {
            setIsExporting(false);
        }
    }

    async function handleSubtitleExport() {
        // Filter panels with subtitles
        const panelsWithSubtitlesToExport = panels.filter((p: any) => 
            project?.comicMode === "action" ? (p.dialogue || p.sfxConfig) : p.dialogue
        );

        if (panelsWithSubtitlesToExport.length === 0) {
            toastRef.current.error("没有包含字幕的分镜");
            return;
        }

        setIsExportingSubtitles(true);
        setSubtitleExportProgress({ current: 0, total: panelsWithSubtitlesToExport.length });

        try {
            const results: Array<{ panelId: string; url?: string; data?: any; error?: string }> = [];
            const jsonData: any[] = [];

            for (let i = 0; i < panelsWithSubtitlesToExport.length; i++) {
                const panel = panelsWithSubtitlesToExport[i];
                setSubtitleExportProgress({ current: i + 1, total: panelsWithSubtitlesToExport.length });

                try {
                    const res = await fetch(
                        `/api/projects/${projectId}/panels/${panel.id}/subtitle-layer?format=${selectedSubtitleFormat}`
                    );

                    if (!res.ok) {
                        const errorData = await res.json();
                        results.push({ panelId: panel.id, error: errorData.error || "导出失败" });
                        continue;
                    }

                    const data = await res.json();

                    if (selectedSubtitleFormat === "json") {
                        jsonData.push(data);
                    } else {
                        // PNG or SVG - trigger download
                        if (data.url) {
                            const link = document.createElement("a");
                            link.href = data.url;
                            link.download = `panel_${panel.order + 1}_subtitle_layer.${selectedSubtitleFormat}`;
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                            results.push({ panelId: panel.id, url: data.url });
                        }
                    }
                } catch (err) {
                    results.push({ panelId: panel.id, error: err instanceof Error ? err.message : "导出失败" });
                }

                // Small delay to avoid overwhelming the server
                if (i < panelsWithSubtitlesToExport.length - 1) {
                    await new Promise(resolve => setTimeout(resolve, 100));
                }
            }

            // For JSON format, download as single file
            if (selectedSubtitleFormat === "json" && jsonData.length > 0) {
                const jsonBlob = new Blob([JSON.stringify(jsonData, null, 2)], { type: "application/json" });
                const url = URL.createObjectURL(jsonBlob);
                const link = document.createElement("a");
                link.href = url;
                link.download = `${project?.name?.replace(/[^a-zA-Z0-9]/g, "_") || "subtitles"}_layers.json`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
            }

            const successCount = results.filter(r => !r.error).length;
            const failCount = results.filter(r => r.error).length;

            if (successCount > 0) {
                toastRef.current.success(
                    `字幕层导出完成！成功 ${successCount} 个${failCount > 0 ? `，失败 ${failCount} 个` : ""}`
                );
            } else {
                toastRef.current.error("字幕层导出失败");
            }
        } catch (err) {
            toastRef.current.error("导出过程中出现错误，请稍后重试");
        } finally {
            setIsExportingSubtitles(false);
            setSubtitleExportProgress({ current: 0, total: 0 });
        }
    }

    const formatIcons: Record<string, typeof FileImage> = {
        webtoon: Smartphone,
        png: FileImage,
        pdf: FileText,
        subtitle: Type,
    };

    // Check if subtitle export is available (Action Mode or panels with dialogue)
    const hasSubtitles = project?.comicMode === "action" || panels.some((p: any) => p.dialogue || p.sfxConfig);
    const panelsWithSubtitles = panels.filter((p: any) => 
        project?.comicMode === "action" ? (p.dialogue || p.sfxConfig) : p.dialogue
    );

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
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
                    <div className="py-4">
                        <PageContainer maxWidth="6xl">
                            {/* Compact header: Title, description, and stats */}
                            <div className="mb-4 space-y-3">
                                <div className="flex items-center gap-3">
                                    <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                                        <Download className="h-5 w-5 text-primary" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <h1 className="text-xl font-semibold tracking-tight truncate">导出漫画</h1>
                                        <p className="text-xs text-muted-foreground truncate">选择导出格式并下载你的漫画作品</p>
                                    </div>
                                </div>
                                
                                {/* Stats inline with title */}
                                {panels.length > 0 && (
                                    <div className="flex items-center gap-4 px-1">
                                        <div className="flex items-center gap-2">
                                            <div className="text-lg font-semibold text-primary">{panels.length}</div>
                                            <div className="text-xs text-muted-foreground">可导出分镜</div>
                                        </div>
                                        <div className="h-4 w-px bg-border" />
                                        <div className="flex items-center gap-2">
                                            <div className="text-lg font-semibold">{panels.filter(p => p.dialogue).length}</div>
                                            <div className="text-xs text-muted-foreground">包含台词</div>
                                        </div>
                                        {hasSubtitles && (
                                            <>
                                                <div className="h-4 w-px bg-border" />
                                                <div className="flex items-center gap-2">
                                                    <div className="text-lg font-semibold">{panelsWithSubtitles.length}</div>
                                                    <div className="text-xs text-muted-foreground">含字幕层</div>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="space-y-4">
                                {/* Format selection - compact button group */}
                                <div className="space-y-3">
                                    <h3 className="font-semibold text-sm text-muted-foreground">选择导出格式</h3>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                        {EXPORT_FORMATS.map((format) => {
                                            const Icon = formatIcons[format.value];
                                            const isSelected = selectedFormat === format.value;
                                            return (
                                                <Button
                                                    key={format.value}
                                                    variant={isSelected ? "default" : "outline"}
                                                    className={cn(
                                                        "h-auto py-3 px-4 flex flex-col items-center gap-2 transition-all",
                                                        isSelected && "shadow-md"
                                                    )}
                                                    onClick={() => setSelectedFormat(format.value)}
                                                >
                                                    <Icon className={cn(
                                                        "h-5 w-5",
                                                        isSelected ? "text-primary-foreground" : "text-muted-foreground"
                                                    )} />
                                                    <div className="text-xs font-medium">{format.label}</div>
                                                </Button>
                                            );
                                        })}
                                        
                                        {/* Subtitle layer export option */}
                                        {hasSubtitles && (
                                            <Button
                                                variant={selectedFormat === "subtitle" ? "default" : "outline"}
                                                className={cn(
                                                    "h-auto py-3 px-4 flex flex-col items-center gap-2 transition-all",
                                                    selectedFormat === "subtitle" && "shadow-md"
                                                )}
                                                onClick={() => setSelectedFormat("subtitle")}
                                            >
                                                <Type className={cn(
                                                    "h-5 w-5",
                                                    selectedFormat === "subtitle" ? "text-primary-foreground" : "text-muted-foreground"
                                                )} />
                                                <div className="text-xs font-medium">字幕层</div>
                                            </Button>
                                        )}
                                    </div>
                                </div>

                                {/* Subtitle format selection (shown when subtitle is selected) */}
                                {selectedFormat === "subtitle" && hasSubtitles && (
                                    <div className="space-y-2 pt-3 border-t">
                                        <h4 className="font-medium text-xs text-muted-foreground">字幕格式</h4>
                                        <div className="flex gap-2">
                                            {(["png", "json", "svg"] as const).map((format) => (
                                                <Button
                                                    key={format}
                                                    variant={selectedSubtitleFormat === format ? "default" : "outline"}
                                                    size="sm"
                                                    className="flex-1 h-9"
                                                    onClick={() => setSelectedSubtitleFormat(format)}
                                                >
                                                    <span className="text-xs font-medium">
                                                        {format === "png" ? "PNG" : format === "json" ? "JSON" : "SVG"}
                                                    </span>
                                                </Button>
                                            ))}
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {selectedSubtitleFormat === "png" ? "透明图片" : selectedSubtitleFormat === "json" ? "数据格式" : "矢量图"} · {panelsWithSubtitles.length} 个分镜
                                        </p>
                                    </div>
                                )}

                                {/* Version selection (only for Action Mode projects, hidden when exporting subtitles) */}
                                {project?.comicMode === "action" && selectedFormat !== "subtitle" && (
                                    <div className="space-y-2 pt-3 border-t">
                                        <h4 className="font-medium text-xs text-muted-foreground">选择版本</h4>
                                        <div className="flex gap-2">
                                            <Button
                                                variant={selectedVersion === "comic" ? "default" : "outline"}
                                                size="sm"
                                                className="flex-1 h-9"
                                                onClick={() => setSelectedVersion("comic")}
                                            >
                                                <span className="text-xs font-medium">有字幕</span>
                                            </Button>
                                            <Button
                                                variant={selectedVersion === "clean" ? "default" : "outline"}
                                                size="sm"
                                                className="flex-1 h-9"
                                                onClick={() => setSelectedVersion("clean")}
                                            >
                                                <span className="text-xs font-medium">无字幕</span>
                                            </Button>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {selectedVersion === "comic" ? "包含对话和特效" : "纯图片，用于视频导出"}
                                        </p>
                                    </div>
                                )}

                                {/* Export button */}
                                <div className="pt-3 border-t">
                                    <Button
                                        className="w-full"
                                        size="lg"
                                        onClick={selectedFormat === "subtitle" ? handleSubtitleExport : handleExport}
                                        disabled={
                                            selectedFormat === "subtitle"
                                                ? isExportingSubtitles || panelsWithSubtitles.length === 0
                                                : isExporting || panels.length === 0
                                        }
                                    >
                                        {selectedFormat === "subtitle" ? (
                                            isExportingSubtitles ? (
                                                <>
                                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                    导出中 ({subtitleExportProgress.current}/{subtitleExportProgress.total})
                                                </>
                                            ) : (
                                                <>
                                                    <Download className="mr-2 h-4 w-4" />
                                                    导出字幕层 ({selectedSubtitleFormat.toUpperCase()})
                                                </>
                                            )
                                        ) : isExporting ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                导出中...
                                            </>
                                        ) : (
                                            <>
                                                <Download className="mr-2 h-4 w-4" />
                                                导出 {EXPORT_FORMATS.find((f) => f.value === selectedFormat)?.label}
                                            </>
                                        )}
                                    </Button>
                                    {panels.length === 0 && (
                                        <p className="text-xs text-muted-foreground text-center mt-2">
                                            请先完成漫画生成
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Preview - collapsible */}
                            {panels.length > 0 && (
                                <div className="mt-6">
                                    <Card>
                                        <CardHeader className="pb-3">
                                            <div className="flex items-center justify-between">
                                                <CardTitle className="text-base">预览</CardTitle>
                                                <Badge variant="secondary" className="text-xs">
                                                    {panels.length} 个分镜
                                                </Badge>
                                            </div>
                                        </CardHeader>
                                        <CardContent className="p-0">
                                            {selectedFormat === "webtoon" ? (
                                                // Webtoon preview - vertical scroll with navigation
                                                <div className="relative">
                                                    <div className="max-h-[500px] overflow-y-auto">
                                                        {panels.map((panel, index) => (
                                                            <div key={panel.id} className="relative group">
                                                                <img
                                                                    src={panel.imageUrl}
                                                                    alt={`Panel ${index + 1}`}
                                                                    className="w-full"
                                                                />
                                                                {panel.dialogue && (
                                                                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-sm text-black px-3 py-1.5 rounded-full text-xs shadow-xl max-w-[80%] text-center font-medium">
                                                                        {panel.dialogue}
                                                                    </div>
                                                                )}
                                                                <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm text-white px-2 py-0.5 rounded text-[10px] font-medium">
                                                                    {index + 1}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            ) : (
                                                // Grid preview for PNG/PDF with expand
                                                <div className="p-4">
                                                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                                                        {panels.slice(0, 12).map((panel, index) => (
                                                            <div
                                                                key={panel.id}
                                                                className="aspect-[4/3] relative rounded-lg overflow-hidden group cursor-pointer border"
                                                                onClick={() => setExpandedImage(panel.imageUrl)}
                                                            >
                                                                <img
                                                                    src={panel.imageUrl}
                                                                    alt={`Panel ${index + 1}`}
                                                                    className="w-full h-full object-cover transition-transform group-hover:scale-105"
                                                                />
                                                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
                                                                <div className="absolute top-1 right-1 bg-black/70 backdrop-blur-sm text-white text-[10px] px-1.5 py-0.5 rounded font-medium">
                                                                    {index + 1}
                                                                </div>
                                                                <div className="absolute bottom-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                                    <div className="bg-white/90 backdrop-blur-sm p-1 rounded">
                                                                        <Maximize2 className="h-3 w-3 text-foreground" />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                    {panels.length > 12 && (
                                                        <div className="text-center pt-3 mt-3 border-t">
                                                            <Badge variant="secondary" className="text-xs">
                                                                还有 {panels.length - 12} 个分镜
                                                            </Badge>
                                                        </div>
                                                    )}
                                                    {selectedFormat !== "webtoon" && (
                                                        <p className="text-xs text-muted-foreground text-center mt-3">
                                                            点击预览图可放大查看
                                                        </p>
                                                    )}
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>
                                </div>
                            )}
                        </PageContainer>
                    </div>
                </main>
            </div>

            {/* Expanded image modal */}
            {expandedImage && (
                <div
                    className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
                    onClick={() => setExpandedImage(null)}
                >
                    <div className="relative max-w-7xl max-h-full">
                        <img
                            src={expandedImage}
                            alt="Expanded panel"
                            className="max-w-full max-h-[90vh] object-contain rounded-lg"
                            onClick={(e) => e.stopPropagation()}
                        />
                        <button
                            onClick={() => setExpandedImage(null)}
                            className="absolute top-4 right-4 h-10 w-10 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
                        >
                            <X className="h-5 w-5 text-white" />
                        </button>
                        {panels.length > 1 && (
                            <>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        const currentIndex = panels.findIndex(p => p.imageUrl === expandedImage);
                                        const prevIndex = currentIndex > 0 ? currentIndex - 1 : panels.length - 1;
                                        setExpandedImage(panels[prevIndex].imageUrl);
                                    }}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
                                >
                                    <ChevronLeft className="h-6 w-6 text-white" />
                                </button>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        const currentIndex = panels.findIndex(p => p.imageUrl === expandedImage);
                                        const nextIndex = currentIndex < panels.length - 1 ? currentIndex + 1 : 0;
                                        setExpandedImage(panels[nextIndex].imageUrl);
                                    }}
                                    className="absolute right-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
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
