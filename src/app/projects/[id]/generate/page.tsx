"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Card, CardHeader, CardTitle, CardContent } from "@/components/ui";
import { ArrowLeft, Wand2, Loader2, Play, Pause, RotateCcw, CheckCircle, XCircle, AlertCircle } from "lucide-react";
import { PANEL_STATUS_CONFIG } from "@/lib/constants";

interface GeneratePageProps {
    params: Promise<{ id: string }>;
}

export default function GeneratePage({ params }: GeneratePageProps) {
    const router = useRouter();
    const [projectId, setProjectId] = useState<string>("");
    const [isLoading, setIsLoading] = useState(true);
    const [project, setProject] = useState<any>(null);
    const [panels, setPanels] = useState<any[]>([]);
    const [isGenerating, setIsGenerating] = useState(false);
    const [currentPanelIndex, setCurrentPanelIndex] = useState(0);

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
                setPanels(data.panels || []);
            } catch (err) {
                console.error("Failed to fetch project:", err);
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId]);

    async function startGeneration() {
        setIsGenerating(true);
        setCurrentPanelIndex(0);

        try {
            // Call real panel generation API
            const res = await fetch(`/api/projects/${projectId}/panels/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ generateAll: true }),
            });

            if (!res.ok) {
                const errorData = await res.json();
                console.error("Generation failed:", errorData.error);
                alert(`生成失败: ${errorData.error}`);
                setIsGenerating(false);
                return;
            }

            const result = await res.json();
            console.log("Generation result:", result);

            // Refresh project data to get updated panels
            const projectRes = await fetch(`/api/projects/${projectId}`);
            const projectData = await projectRes.json();
            setProject(projectData);
            setPanels(projectData.panels || []);
        } catch (err) {
            console.error("Generation error:", err);
            alert("生成过程中出现错误");
        } finally {
            setIsGenerating(false);
        }
    }

    function handleContinue() {
        router.push(`/projects/${projectId}/export`);
    }

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
            </div>
        );
    }

    const completedCount = panels.filter(p => p.imageUrl || p.status === "APPROVED").length;
    const progress = panels.length > 0 ? (completedCount / panels.length) * 100 : 0;

    return (
        <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
            {/* Header */}
            <header className="border-b bg-background/95 backdrop-blur sticky top-0 z-50">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex h-16 items-center justify-between">
                        <div className="flex items-center gap-4">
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
                        {completedCount === panels.length && panels.length > 0 && (
                            <Button onClick={handleContinue}>
                                导出漫画
                            </Button>
                        )}
                    </div>
                </div>
            </header>

            {/* Main content */}
            <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="max-w-5xl mx-auto">
                    <div className="mb-8">
                        <h2 className="text-2xl font-bold flex items-center gap-2">
                            <Wand2 className="h-6 w-6 text-primary-500" />
                            生成漫画
                        </h2>
                        <p className="mt-2 text-muted-foreground">
                            基于分镜自动生成一致性漫画，每格图像都会参考角色母图
                        </p>
                    </div>

                    {/* Progress bar */}
                    <Card className="mb-8">
                        <CardContent className="py-6">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <div className="text-2xl font-bold">{completedCount} / {panels.length}</div>
                                    <div className="text-sm text-muted-foreground">已完成分镜</div>
                                </div>
                                <div className="flex gap-2">
                                    <Button
                                        onClick={startGeneration}
                                        disabled={isGenerating || panels.length === 0}
                                        size="lg"
                                    >
                                        {isGenerating ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                生成中...
                                            </>
                                        ) : completedCount === panels.length && panels.length > 0 ? (
                                            <>
                                                <RotateCcw className="mr-2 h-4 w-4" />
                                                重新生成
                                            </>
                                        ) : (
                                            <>
                                                <Play className="mr-2 h-4 w-4" />
                                                开始生成
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </div>

                            {/* Progress bar */}
                            <div className="h-3 bg-muted rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-gradient-to-r from-primary-500 to-accent-500 transition-all duration-500"
                                    style={{ width: `${progress}%` }}
                                />
                            </div>
                        </CardContent>
                    </Card>

                    {/* Panels grid */}
                    {panels.length === 0 ? (
                        <Card>
                            <CardContent className="py-12 text-center">
                                <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                                    <Wand2 className="h-8 w-8 text-muted-foreground" />
                                </div>
                                <p className="text-muted-foreground mb-4">
                                    还没有分镜<br />
                                    请先完成故事解析
                                </p>
                                <Link href={`/projects/${projectId}/story`}>
                                    <Button>返回故事输入</Button>
                                </Link>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                            {panels.map((panel, index) => {
                                const isCurrentlyGenerating = isGenerating && index === currentPanelIndex;
                                const statusConfig = PANEL_STATUS_CONFIG[panel.status as keyof typeof PANEL_STATUS_CONFIG];

                                return (
                                    <Card
                                        key={panel.id}
                                        className={`overflow-hidden transition-all ${isCurrentlyGenerating ? 'ring-2 ring-primary-500 animate-pulse' : ''
                                            }`}
                                    >
                                        {/* Panel image */}
                                        <div className="aspect-[4/3] bg-muted relative">
                                            {panel.imageUrl ? (
                                                <img
                                                    src={panel.imageUrl}
                                                    alt={`Panel ${index + 1}`}
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <div className="absolute inset-0 flex items-center justify-center">
                                                    {isCurrentlyGenerating ? (
                                                        <div className="text-center">
                                                            <Loader2 className="h-8 w-8 animate-spin text-primary-500 mx-auto mb-2" />
                                                            <span className="text-sm text-muted-foreground">生成中...</span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-sm text-muted-foreground">待生成</span>
                                                    )}
                                                </div>
                                            )}

                                            {/* Panel number badge */}
                                            <div className="absolute top-2 left-2 h-6 w-6 rounded-full bg-black/50 text-white flex items-center justify-center text-xs font-medium">
                                                {index + 1}
                                            </div>

                                            {/* Status icon */}
                                            {panel.status === "APPROVED" && (
                                                <div className="absolute top-2 right-2">
                                                    <CheckCircle className="h-5 w-5 text-green-500" />
                                                </div>
                                            )}
                                            {panel.status === "REJECTED" && (
                                                <div className="absolute top-2 right-2">
                                                    <XCircle className="h-5 w-5 text-red-500" />
                                                </div>
                                            )}
                                        </div>

                                        {/* Panel info */}
                                        <CardContent className="p-3">
                                            <p className="text-sm line-clamp-2">{panel.action}</p>
                                            {panel.dialogue && (
                                                <p className="text-xs text-muted-foreground mt-1 italic">
                                                    "{panel.dialogue}"
                                                </p>
                                            )}
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
