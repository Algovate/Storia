"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button, Card, CardHeader, CardTitle, CardDescription, CardContent, Badge, ToastContainer, useToast, Skeleton } from "@/components/ui";
import { Header, Sidebar, PageContainer, PageHeader, Breadcrumb } from "@/components/layout";
import { Download, Loader2, FileImage, FileText, Smartphone, Check, BookText, Users, LayoutGrid, Wand2, Maximize2, ChevronLeft, ChevronRight, X } from "lucide-react";
import { EXPORT_FORMATS } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface ExportPageProps {
    params: Promise<{ id: string }>;
}

export default function ExportPage({ params }: ExportPageProps) {
    const [projectId, setProjectId] = useState<string>("");
    const [isLoading, setIsLoading] = useState(true);
    const [project, setProject] = useState<any>(null);
    const [panels, setPanels] = useState<any[]>([]);
    const [selectedFormat, setSelectedFormat] = useState<string>("webtoon");
    const [isExporting, setIsExporting] = useState(false);
    const [expandedImage, setExpandedImage] = useState<string | null>(null);
    const [previewIndex, setPreviewIndex] = useState(0);
    const toast = useToast();

    // Resolve params
    useEffect(() => {
        params.then((p) => setProjectId(p.id));
    }, [params]);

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
                toast.error("加载项目失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId, toast]);

    async function handleExport() {
        if (panels.length === 0) {
            toast.error("没有可导出的分镜，请先完成漫画生成");
            return;
        }

        setIsExporting(true);

        try {
            const res = await fetch(`/api/projects/${projectId}/export`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ format: selectedFormat }),
            });

            if (!res.ok) {
                const errorData = await res.json();
                toast.error(`导出失败: ${errorData.error || "未知错误"}`);
                return;
            }

            const result = await res.json();

            // Handle different export formats
            if (result.exportUrl) {
                // For all formats, open in new tab (PNG format shows download page)
                window.open(result.exportUrl, "_blank");
            }

            toast.success(`导出完成！共 ${result.panelCount} 个分镜`);
        } catch (err) {
            toast.error("导出过程中出现错误，请稍后重试");
        } finally {
            setIsExporting(false);
        }
    }

    function handlePrevious() {
        setPreviewIndex((prev) => (prev > 0 ? prev - 1 : panels.length - 1));
    }

    function handleNext() {
        setPreviewIndex((prev) => (prev < panels.length - 1 ? prev + 1 : 0));
    }

    const formatIcons: Record<string, typeof FileImage> = {
        webtoon: Smartphone,
        png: FileImage,
        pdf: FileText,
    };

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    const sidebarSteps = [
        {
            id: "story",
            title: "故事输入",
            description: "输入故事文本",
            icon: "BookText" as const,
            href: `/projects/${projectId}/story`,
            status: "completed" as const,
        },
        {
            id: "characters",
            title: "角色确认",
            description: "生成角色母图",
            icon: "Users" as const,
            href: `/projects/${projectId}/characters`,
            status: "completed" as const,
        },
        {
            id: "storyboard",
            title: "分镜编辑",
            description: "调整分镜设置",
            icon: "LayoutGrid" as const,
            href: `/projects/${projectId}/storyboard`,
            status: "completed" as const,
        },
        {
            id: "generate",
            title: "生成漫画",
            description: "开始生成",
            icon: "Wand2" as const,
            href: `/projects/${projectId}/generate`,
            status: "completed" as const,
        },
        {
            id: "export",
            title: "导出",
            description: "下载作品",
            icon: "Download" as const,
            href: `/projects/${projectId}/export`,
            status: "current" as const,
        },
    ];

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <ToastContainer toasts={toast.toasts} onClose={toast.removeToast} />
            <Header showNewProject={true} projectName={project?.name} projectStatus={project?.status} />

            <div className="flex flex-1 overflow-hidden">
                <Sidebar projectId={projectId} steps={sidebarSteps} />

                <main className="flex-1 overflow-y-auto">
                    <div className="py-8">
                        <PageContainer maxWidth="6xl">
                            <Breadcrumb
                                items={[
                                    { label: "项目", href: "/" },
                                    { label: project?.name || "", href: `/projects/${projectId}` },
                                    { label: "导出漫画" },
                                ]}
                                className="mb-6"
                            />

                            <PageHeader
                                title="导出漫画"
                                description="选择导出格式并下载你的漫画作品"
                                icon={Download}
                            />

                            {/* Summary card */}
                            {panels.length > 0 && (
                                <Card className="mb-6">
                                    <CardContent className="py-4">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-6">
                                                <div>
                                                    <div className="text-2xl font-bold text-primary">{panels.length}</div>
                                                    <div className="text-xs text-muted-foreground">可导出分镜</div>
                                                </div>
                                                <div className="h-12 w-px bg-border" />
                                                <div>
                                                    <div className="text-2xl font-bold">{panels.filter(p => p.dialogue).length}</div>
                                                    <div className="text-xs text-muted-foreground">包含台词</div>
                                                </div>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            )}

                            <div className="grid gap-8 lg:grid-cols-2">
                                {/* Format selection */}
                                <div className="space-y-4">
                                    <h3 className="font-semibold text-lg">选择格式</h3>
                                    {EXPORT_FORMATS.map((format) => {
                                        const Icon = formatIcons[format.value];
                                        const isSelected = selectedFormat === format.value;
                                        return (
                                            <Card
                                                key={format.value}
                                                variant="interactive"
                                                className={cn(
                                                    "cursor-pointer transition-all",
                                                    isSelected && "ring-2 ring-primary border-primary shadow-md"
                                                )}
                                                onClick={() => setSelectedFormat(format.value)}
                                            >
                                                <CardContent className="p-5 flex items-center gap-4">
                                                    <div
                                                        className={cn(
                                                            "h-14 w-14 rounded-xl flex items-center justify-center transition-all",
                                                            isSelected
                                                                ? "bg-primary text-primary-foreground shadow-lg scale-105"
                                                                : "bg-muted text-muted-foreground"
                                                        )}
                                                    >
                                                        <Icon className="h-7 w-7" />
                                                    </div>
                                                    <div className="flex-1">
                                                        <div className="font-semibold text-base">{format.label}</div>
                                                        <div className="text-sm text-muted-foreground mt-0.5">{format.description}</div>
                                                    </div>
                                                    {isSelected && (
                                                        <div className="h-6 w-6 rounded-full bg-primary flex items-center justify-center">
                                                            <Check className="h-4 w-4 text-primary-foreground" />
                                                        </div>
                                                    )}
                                                </CardContent>
                                            </Card>
                                        );
                                    })}

                                    <Button
                                        className="w-full mt-6"
                                        size="lg"
                                        onClick={handleExport}
                                        disabled={isExporting || panels.length === 0}
                                    >
                                        {isExporting ? (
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
                                        <p className="text-sm text-muted-foreground text-center mt-2">
                                            请先完成漫画生成
                                        </p>
                                    )}
                                </div>

                                {/* Preview */}
                                <div>
                                    <h3 className="font-semibold text-lg mb-4">预览</h3>
                                    <Card className="overflow-hidden">
                                        <CardContent className="p-0">
                                            {panels.length === 0 ? (
                                                <div className="py-20 text-center">
                                                    <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center mx-auto mb-6 ring-1 ring-primary/20">
                                                        <FileImage className="h-10 w-10 text-primary" />
                                                    </div>
                                                    <h3 className="text-lg font-semibold mb-2">还没有生成的图像</h3>
                                                    <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                                                        请先完成漫画生成
                                                    </p>
                                                </div>
                                            ) : selectedFormat === "webtoon" ? (
                                                // Webtoon preview - vertical scroll with navigation
                                                <div className="relative">
                                                    <div className="max-h-[600px] overflow-y-auto">
                                                        {panels.map((panel, index) => (
                                                            <div key={panel.id} className="relative group">
                                                                <img
                                                                    src={panel.imageUrl}
                                                                    alt={`Panel ${index + 1}`}
                                                                    className="w-full"
                                                                />
                                                                {panel.dialogue && (
                                                                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-sm text-black px-4 py-2 rounded-full text-sm shadow-xl max-w-[80%] text-center font-medium">
                                                                        {panel.dialogue}
                                                                    </div>
                                                                )}
                                                                <div className="absolute top-4 left-4 bg-black/70 backdrop-blur-sm text-white px-3 py-1 rounded-lg text-xs font-medium">
                                                                    分镜 {index + 1}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            ) : (
                                                // Grid preview for PNG/PDF with expand
                                                <div className="p-4">
                                                    <div className="grid grid-cols-2 gap-3 mb-4">
                                                        {panels.slice(0, 8).map((panel, index) => (
                                                            <div
                                                                key={panel.id}
                                                                className="aspect-[4/3] relative rounded-lg overflow-hidden group cursor-pointer"
                                                                onClick={() => setExpandedImage(panel.imageUrl)}
                                                            >
                                                                <img
                                                                    src={panel.imageUrl}
                                                                    alt={`Panel ${index + 1}`}
                                                                    className="w-full h-full object-cover transition-transform group-hover:scale-105"
                                                                />
                                                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
                                                                <div className="absolute top-2 right-2 bg-black/70 backdrop-blur-sm text-white text-xs px-2 py-1 rounded font-medium">
                                                                    {index + 1}
                                                                </div>
                                                                <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                                    <div className="bg-white/90 backdrop-blur-sm p-1.5 rounded-lg">
                                                                        <Maximize2 className="h-4 w-4 text-foreground" />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                    {panels.length > 8 && (
                                                        <div className="text-center pt-2 border-t">
                                                            <Badge variant="secondary" className="text-sm">
                                                                还有 {panels.length - 8} 个分镜
                                                            </Badge>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>

                                    <div className="mt-4 flex items-center justify-center gap-4">
                                        <Badge variant="outline" className="text-sm px-4 py-1.5">
                                            共 {panels.length} 个分镜
                                        </Badge>
                                        {selectedFormat !== "webtoon" && panels.length > 0 && (
                                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                                <span>点击预览图可放大查看</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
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
