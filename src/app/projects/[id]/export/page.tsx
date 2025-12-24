"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button, Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui";
import { ArrowLeft, Download, Loader2, FileImage, FileText, Smartphone, Check } from "lucide-react";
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

    // Resolve params
    useEffect(() => {
        params.then(p => setProjectId(p.id));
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
        setIsExporting(true);

        try {
            const res = await fetch(`/api/projects/${projectId}/export`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ format: selectedFormat }),
            });

            if (!res.ok) {
                const errorData = await res.json();
                alert(`导出失败: ${errorData.error}`);
                return;
            }

            const result = await res.json();

            // Open the export URL in new tab
            if (result.exportUrl) {
                window.open(result.exportUrl, "_blank");
            }

            alert(`导出完成！共 ${result.panelCount} 个分镜`);
        } catch (err) {
            console.error("Export error:", err);
            alert("导出过程中出现错误");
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
                <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
            {/* Header */}
            <header className="border-b bg-background/95 backdrop-blur sticky top-0 z-50">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex h-16 items-center gap-4">
                        <Link
                            href={`/projects/${projectId}`}
                            className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            <span>返回</span>
                        </Link>
                        <div className="h-4 w-px bg-border" />
                        <h1 className="font-semibold">{project?.name}</h1>
                    </div>
                </div>
            </header>

            {/* Main content */}
            <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="max-w-5xl mx-auto">
                    <div className="mb-8">
                        <h2 className="text-2xl font-bold flex items-center gap-2">
                            <Download className="h-6 w-6 text-primary-500" />
                            导出漫画
                        </h2>
                        <p className="mt-2 text-muted-foreground">
                            选择导出格式并下载你的漫画
                        </p>
                    </div>

                    <div className="grid gap-8 lg:grid-cols-2">
                        {/* Format selection */}
                        <div className="space-y-4">
                            <h3 className="font-semibold">选择格式</h3>
                            {EXPORT_FORMATS.map((format) => {
                                const Icon = formatIcons[format.value];
                                return (
                                    <Card
                                        key={format.value}
                                        variant="interactive"
                                        className={`cursor-pointer transition-all ${selectedFormat === format.value
                                            ? 'ring-2 ring-primary-500 border-primary-500'
                                            : ''
                                            }`}
                                        onClick={() => setSelectedFormat(format.value)}
                                    >
                                        <CardContent className="p-4 flex items-center gap-4">
                                            <div className={`
                        h-12 w-12 rounded-xl flex items-center justify-center
                        ${selectedFormat === format.value
                                                    ? 'bg-primary-100 text-primary-600 dark:bg-primary-900 dark:text-primary-400'
                                                    : 'bg-muted text-muted-foreground'
                                                }
                      `}>
                                                <Icon className="h-6 w-6" />
                                            </div>
                                            <div className="flex-1">
                                                <div className="font-medium">{format.label}</div>
                                                <div className="text-sm text-muted-foreground">{format.description}</div>
                                            </div>
                                            {selectedFormat === format.value && (
                                                <Check className="h-5 w-5 text-primary-500" />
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
                                        导出 {EXPORT_FORMATS.find(f => f.value === selectedFormat)?.label}
                                    </>
                                )}
                            </Button>
                        </div>

                        {/* Preview */}
                        <div>
                            <h3 className="font-semibold mb-4">预览</h3>
                            <Card className="overflow-hidden">
                                <CardContent className="p-0">
                                    {panels.length === 0 ? (
                                        <div className="py-12 text-center">
                                            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                                                <FileImage className="h-8 w-8 text-muted-foreground" />
                                            </div>
                                            <p className="text-muted-foreground">
                                                还没有生成的图像<br />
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
                                                        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white text-black px-4 py-2 rounded-full text-sm shadow-lg max-w-[80%] text-center">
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
                                                <div key={panel.id} className="aspect-[4/3] relative">
                                                    <img
                                                        src={panel.imageUrl}
                                                        alt={`Panel ${index + 1}`}
                                                        className="w-full h-full object-cover rounded-lg"
                                                    />
                                                </div>
                                            ))}
                                            {panels.length > 8 && (
                                                <div className="aspect-[4/3] bg-muted rounded-lg flex items-center justify-center">
                                                    <span className="text-muted-foreground">
                                                        +{panels.length - 8} 更多
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            <div className="mt-4 text-center text-sm text-muted-foreground">
                                共 {panels.length} 个分镜
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
