"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button, Card, CardHeader, CardTitle, CardDescription, CardContent, Badge, ToastContainer, useToast } from "@/components/ui";
import { Header, Sidebar, PageContainer, PageHeader, Breadcrumb } from "@/components/layout";
import { Download, Loader2, FileImage, FileText, Smartphone, Check, BookText, Users, LayoutGrid, Wand2 } from "lucide-react";
import { EXPORT_FORMATS } from "@/lib/constants";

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
                console.error("Failed to fetch project:", err);
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId]);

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
            console.error("Export error:", err);
            toast.error("导出过程中出现错误，请稍后重试");
        } finally {
            setIsExporting(false);
        }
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

                            <div className="grid gap-8 lg:grid-cols-2">
                                {/* Format selection */}
                                <div className="space-y-4">
                                    <h3 className="font-semibold text-lg">选择格式</h3>
                                    {EXPORT_FORMATS.map((format) => {
                                        const Icon = formatIcons[format.value];
                                        return (
                                            <Card
                                                key={format.value}
                                                variant="interactive"
                                                className={`cursor-pointer transition-all ${
                                                    selectedFormat === format.value
                                                        ? "ring-2 ring-primary border-primary"
                                                        : ""
                                                }`}
                                                onClick={() => setSelectedFormat(format.value)}
                                            >
                                                <CardContent className="p-4 flex items-center gap-4">
                                                    <div
                                                        className={`
                                                        h-12 w-12 rounded-xl flex items-center justify-center transition-colors
                                                        ${
                                                            selectedFormat === format.value
                                                                ? "bg-primary-100 text-primary-600 dark:bg-primary-900 dark:text-primary-400"
                                                                : "bg-muted text-muted-foreground"
                                                        }
                                                    `}
                                                    >
                                                        <Icon className="h-6 w-6" />
                                                    </div>
                                                    <div className="flex-1">
                                                        <div className="font-medium">{format.label}</div>
                                                        <div className="text-sm text-muted-foreground">{format.description}</div>
                                                    </div>
                                                    {selectedFormat === format.value && (
                                                        <Check className="h-5 w-5 text-primary" />
                                                    )}
                                                </CardContent>
                                            </Card>
                                        );
                                    })}

                                    <Button
                                        className="w-full mt-4"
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
                                                <div className="py-16 text-center">
                                                    <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                                                        <FileImage className="h-8 w-8 text-muted-foreground" />
                                                    </div>
                                                    <p className="text-muted-foreground">
                                                        还没有生成的图像
                                                        <br />
                                                        请先完成漫画生成
                                                    </p>
                                                </div>
                                            ) : selectedFormat === "webtoon" ? (
                                                // Webtoon preview - vertical scroll
                                                <div className="max-h-[600px] overflow-y-auto">
                                                    {panels.map((panel, index) => (
                                                        <div key={panel.id} className="relative">
                                                            <img
                                                                src={panel.imageUrl}
                                                                alt={`Panel ${index + 1}`}
                                                                className="w-full"
                                                            />
                                                            {panel.dialogue && (
                                                                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-sm text-black px-4 py-2 rounded-full text-sm shadow-lg max-w-[80%] text-center">
                                                                    {panel.dialogue}
                                                                </div>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                // Grid preview for PNG/PDF
                                                <div className="p-4 grid grid-cols-2 gap-2">
                                                    {panels.slice(0, 8).map((panel, index) => (
                                                        <div key={panel.id} className="aspect-[4/3] relative rounded-lg overflow-hidden">
                                                            <img
                                                                src={panel.imageUrl}
                                                                alt={`Panel ${index + 1}`}
                                                                className="w-full h-full object-cover"
                                                            />
                                                            <div className="absolute top-1 right-1 bg-black/50 text-white text-xs px-1.5 py-0.5 rounded">
                                                                {index + 1}
                                                            </div>
                                                        </div>
                                                    ))}
                                                    {panels.length > 8 && (
                                                        <div className="aspect-[4/3] bg-muted rounded-lg flex items-center justify-center">
                                                            <Badge variant="secondary">
                                                                +{panels.length - 8} 更多
                                                            </Badge>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>

                                    <div className="mt-4 text-center">
                                        <Badge variant="outline" className="text-sm">
                                            共 {panels.length} 个分镜
                                        </Badge>
                                    </div>
                                </div>
                            </div>
                        </PageContainer>
                    </div>
                </main>
            </div>
        </div>
    );
}
