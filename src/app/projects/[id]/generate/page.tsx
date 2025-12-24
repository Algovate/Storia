"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Card, CardHeader, CardTitle, CardContent, Badge } from "@/components/ui";
import { Header, Sidebar, PageContainer, PageHeader, Breadcrumb } from "@/components/layout";
import { Wand2, Loader2, Play, RotateCcw, CheckCircle, XCircle, BookText, Users, LayoutGrid, Download } from "lucide-react";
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
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    const completedCount = panels.filter((p) => p.imageUrl || p.status === "APPROVED").length;
    const progress = panels.length > 0 ? (completedCount / panels.length) * 100 : 0;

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
            status: completedCount === panels.length && panels.length > 0 ? ("completed" as const) : ("current" as const),
        },
        {
            id: "export",
            title: "导出",
            description: "下载作品",
            icon: "Download" as const,
            href: `/projects/${projectId}/export`,
            status: completedCount === panels.length && panels.length > 0 ? ("pending" as const) : ("disabled" as const),
        },
    ];

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Header
                showNewProject={true}
                projectName={project?.name}
                projectStatus={project?.status}
            />

            <div className="flex flex-1 overflow-hidden">
                <Sidebar projectId={projectId} steps={sidebarSteps} />

                <main className="flex-1 overflow-y-auto">
                    <div className="py-8">
                        <PageContainer maxWidth="6xl">
                            <Breadcrumb
                                items={[
                                    { label: "项目", href: "/" },
                                    { label: project?.name || "", href: `/projects/${projectId}` },
                                    { label: "生成漫画" },
                                ]}
                                className="mb-6"
                            />

                            <PageHeader
                                title="生成漫画"
                                description="基于分镜自动生成一致性漫画，每格图像都会参考角色母图"
                                icon={Wand2}
                                action={
                                    completedCount === panels.length && panels.length > 0 && (
                                        <Button onClick={handleContinue} size="sm">
                                            导出漫画
                                        </Button>
                                    )
                                }
                            />

                            {/* Progress card */}
                            <Card className="mb-8">
                                <CardContent className="py-6">
                                    <div className="flex items-center justify-between mb-4">
                                        <div>
                                            <div className="text-3xl font-bold mb-1">
                                                {completedCount} / {panels.length}
                                            </div>
                                            <div className="text-sm text-muted-foreground">已完成分镜</div>
                                        </div>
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

                                    {/* Progress bar */}
                                    <div className="h-3 bg-muted rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-gradient-to-r from-primary to-accent transition-all duration-500"
                                            style={{ width: `${progress}%` }}
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Panels grid */}
                            {panels.length === 0 ? (
                                <Card>
                                    <CardContent className="py-16 text-center">
                                        <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                                            <Wand2 className="h-8 w-8 text-muted-foreground" />
                                        </div>
                                        <p className="text-muted-foreground mb-4">
                                            还没有分镜
                                            <br />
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
                                        const hasImage = !!panel.imageUrl;

                                        return (
                                            <Card
                                                key={panel.id}
                                                className={`overflow-hidden transition-all ${
                                                    isCurrentlyGenerating ? "ring-2 ring-primary animate-pulse" : ""
                                                }`}
                                            >
                                                {/* Panel image */}
                                                <div className="aspect-[4/3] bg-muted relative">
                                                    {hasImage ? (
                                                        <img
                                                            src={panel.imageUrl}
                                                            alt={`Panel ${index + 1}`}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    ) : (
                                                        <div className="absolute inset-0 flex items-center justify-center">
                                                            {isCurrentlyGenerating ? (
                                                                <div className="text-center">
                                                                    <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-2" />
                                                                    <span className="text-sm text-muted-foreground">生成中...</span>
                                                                </div>
                                                            ) : (
                                                                <span className="text-sm text-muted-foreground">待生成</span>
                                                            )}
                                                        </div>
                                                    )}

                                                    {/* Panel number badge */}
                                                    <div className="absolute top-2 left-2 h-6 w-6 rounded-full bg-black/60 backdrop-blur-sm text-white flex items-center justify-center text-xs font-medium">
                                                        {index + 1}
                                                    </div>

                                                    {/* Status icon */}
                                                    {panel.status === "APPROVED" && (
                                                        <div className="absolute top-2 right-2">
                                                            <div className="h-6 w-6 rounded-full bg-green-500 flex items-center justify-center">
                                                                <CheckCircle className="h-4 w-4 text-white" />
                                                            </div>
                                                        </div>
                                                    )}
                                                    {panel.status === "REJECTED" && (
                                                        <div className="absolute top-2 right-2">
                                                            <div className="h-6 w-6 rounded-full bg-red-500 flex items-center justify-center">
                                                                <XCircle className="h-4 w-4 text-white" />
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Panel info */}
                                                <CardContent className="p-4">
                                                    <p className="text-sm line-clamp-2 mb-2">{panel.action}</p>
                                                    {panel.dialogue && (
                                                        <p className="text-xs text-muted-foreground italic line-clamp-1">
                                                            "{panel.dialogue}"
                                                        </p>
                                                    )}
                                                    {panel.status && (
                                                        <Badge variant="outline" className="mt-2 text-xs">
                                                            {statusConfig.label}
                                                        </Badge>
                                                    )}
                                                </CardContent>
                                            </Card>
                                        );
                                    })}
                                </div>
                            )}
                        </PageContainer>
                    </div>
                </main>
            </div>
        </div>
    );
}
