"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Card, CardHeader, CardTitle, CardContent, Badge, ToastContainer, useToast, Skeleton } from "@/components/ui";
import { Header, Sidebar, PageContainer, PageHeader, Breadcrumb } from "@/components/layout";
import { Wand2, Loader2, Play, RotateCcw, CheckCircle, XCircle, BookText, Users, LayoutGrid, Download, Sparkles, Clock, AlertCircle } from "lucide-react";
import { PANEL_STATUS_CONFIG } from "@/lib/constants";
import { cn } from "@/lib/utils";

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
    const [regeneratingPanel, setRegeneratingPanel] = useState<string | null>(null);
    const [startTime, setStartTime] = useState<number | null>(null);
    const toast = useToast();
    const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const toastRef = useRef(toast);

    // Update ref when toast changes
    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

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
                toastRef.current.error("加载项目失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId]);

    // Poll for updates when generating
    useEffect(() => {
        if (isGenerating && projectId) {
            pollingIntervalRef.current = setInterval(async () => {
                try {
                    const res = await fetch(`/api/projects/${projectId}`);
                    if (res.ok) {
                        const data = await res.json();
                        const newPanels = data.panels || [];
                        const completedCount = newPanels.filter((p: any) => p.imageUrl || p.status === "APPROVED").length;
                        const totalCount = newPanels.length;

                        setPanels(newPanels);
                        setProject(data);

                        // Check if all panels are completed
                        if (completedCount === totalCount && totalCount > 0) {
                            setIsGenerating(false);
                            if (pollingIntervalRef.current) {
                                clearInterval(pollingIntervalRef.current);
                                pollingIntervalRef.current = null;
                            }
                            toastRef.current.success(`所有分镜生成完成！共 ${totalCount} 个`);
                        }
                    }
                } catch (err) {
                    console.error("Failed to poll project:", err);
                }
            }, 2000); // Poll every 2 seconds

            return () => {
                if (pollingIntervalRef.current) {
                    clearInterval(pollingIntervalRef.current);
                    pollingIntervalRef.current = null;
                }
            };
        }
    }, [isGenerating, projectId, toast]);

    async function startGeneration() {
        setIsGenerating(true);
        setStartTime(Date.now());

        try {
            const res = await fetch(`/api/projects/${projectId}/panels/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ generateAll: true }),
            });

            if (!res.ok) {
                const errorData = await res.json();
                toastRef.current.error(`生成失败: ${errorData.error || "未知错误"}`);
                setIsGenerating(false);
                if (pollingIntervalRef.current) {
                    clearInterval(pollingIntervalRef.current);
                    pollingIntervalRef.current = null;
                }
                return;
            }

            const result = await res.json();
            toastRef.current.success("开始批量生成漫画，请稍候...");

            // Initial refresh
            const projectRes = await fetch(`/api/projects/${projectId}`);
            const projectData = await projectRes.json();
            setProject(projectData);
            setPanels(projectData.panels || []);
        } catch (err) {
            toastRef.current.error("生成过程中出现错误，请稍后重试");
            setIsGenerating(false);
            if (pollingIntervalRef.current) {
                clearInterval(pollingIntervalRef.current);
                pollingIntervalRef.current = null;
            }
        }
    }

    async function regenerateSinglePanel(panelId: string) {
        setRegeneratingPanel(panelId);
        try {
            const res = await fetch(`/api/projects/${projectId}/panels/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId }),
            });

            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.error || "生成失败");
            }

            toastRef.current.success("开始重新生成该分镜...");

            // Poll for updates
            const pollInterval = setInterval(async () => {
                try {
                    const projectRes = await fetch(`/api/projects/${projectId}`);
                    if (projectRes.ok) {
                        const projectData = await projectRes.json();
                        const updatedPanel = projectData.panels?.find((p: any) => p.id === panelId);
                        if (updatedPanel?.imageUrl) {
                            setProject(projectData);
                            setPanels(projectData.panels || []);
                            clearInterval(pollInterval);
                            setRegeneratingPanel(null);
                            toastRef.current.success("分镜重新生成完成");
                        }
                    }
                } catch (err) {
                    console.error("Failed to poll panel:", err);
                }
            }, 2000);

            // Timeout after 60 seconds
            setTimeout(() => {
                clearInterval(pollInterval);
                setRegeneratingPanel(null);
            }, 60000);
        } catch (err) {
            toastRef.current.error(err instanceof Error ? err.message : "重新生成失败");
            setRegeneratingPanel(null);
        }
    }

    function handleContinue() {
        router.push(`/projects/${projectId}/export`);
    }

    function formatElapsedTime(ms: number): string {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        if (minutes > 0) {
            return `${minutes}分${remainingSeconds}秒`;
        }
        return `${remainingSeconds}秒`;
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
    const elapsedTime = startTime ? Date.now() - startTime : 0;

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
            <ToastContainer toasts={toast.toasts} onClose={toast.removeToast} />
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
                                            <Download className="mr-2 h-4 w-4" />
                                            导出漫画
                                        </Button>
                                    )
                                }
                            />

                            {/* Status check: Main character reference image */}
                            {(() => {
                                const mainCharacter = project?.characters?.find((c: any) => c.isMain);
                                const hasGeneratedPanels = panels.some((p: any) => p.imageUrl);
                                const needsRegeneration = hasGeneratedPanels && (!mainCharacter?.referenceImage?.isConfirmed);

                                if (needsRegeneration) {
                                    return (
                                        <Card className="mb-6 border-yellow-200 dark:border-yellow-800 bg-yellow-50 dark:bg-yellow-900/20">
                                            <CardContent className="py-4">
                                                <div className="flex items-start gap-3">
                                                    <AlertCircle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 shrink-0 mt-0.5" />
                                                    <div className="flex-1">
                                                        <h3 className="font-semibold text-yellow-800 dark:text-yellow-200 mb-1">
                                                            角色母图已更新
                                                        </h3>
                                                        <p className="text-sm text-yellow-700 dark:text-yellow-300">
                                                            检测到角色母图已被重新生成，但仍有已生成的分镜图像。为了保持一致性，建议重新生成所有分镜图像。
                                                        </p>
                                                    </div>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    );
                                }

                                if (!mainCharacter?.referenceImage?.isConfirmed) {
                                    return (
                                        <Card className="mb-6 border-yellow-200 dark:border-yellow-800 bg-yellow-50 dark:bg-yellow-900/20">
                                            <CardContent className="py-4">
                                                <div className="flex items-start gap-3">
                                                    <AlertCircle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 shrink-0 mt-0.5" />
                                                    <div className="flex-1">
                                                        <h3 className="font-semibold text-yellow-800 dark:text-yellow-200 mb-1">
                                                            需要先确认角色母图
                                                        </h3>
                                                        <p className="text-sm text-yellow-700 dark:text-yellow-300 mb-3">
                                                            主角色的参考图像尚未确认。请先前往"角色确认"页面生成并确认角色母图。
                                                        </p>
                                                        <Link href={`/projects/${projectId}/characters`}>
                                                            <Button variant="outline" size="sm">
                                                                <Users className="mr-2 h-4 w-4" />
                                                                前往角色确认
                                                            </Button>
                                                        </Link>
                                                    </div>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    );
                                }

                                return null;
                            })()}

                            {/* Progress card */}
                            <Card className="mb-8">
                                <CardContent className="py-6">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                                        <div className="flex items-center gap-6">
                                            <div>
                                                <div className="text-3xl font-bold mb-1 text-primary">
                                                    {completedCount} / {panels.length}
                                                </div>
                                                <div className="text-sm text-muted-foreground">已完成分镜</div>
                                            </div>
                                            {isGenerating && startTime && (
                                                <>
                                                    <div className="h-12 w-px bg-border" />
                                                    <div>
                                                        <div className="text-lg font-semibold flex items-center gap-2">
                                                            <Clock className="h-4 w-4 text-muted-foreground" />
                                                            {formatElapsedTime(elapsedTime)}
                                                        </div>
                                                        <div className="text-xs text-muted-foreground">已用时</div>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                        <Button
                                            onClick={startGeneration}
                                            disabled={isGenerating || panels.length === 0}
                                            size="lg"
                                        >
                                            {isGenerating ? (
                                                <>
                                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                    批量生成中...
                                                </>
                                            ) : completedCount === panels.length && panels.length > 0 ? (
                                                <>
                                                    <RotateCcw className="mr-2 h-4 w-4" />
                                                    批量重新生成
                                                </>
                                            ) : (
                                                <>
                                                    <Play className="mr-2 h-4 w-4" />
                                                    批量生成所有分镜
                                                </>
                                            )}
                                        </Button>
                                    </div>

                                    {/* Progress bar */}
                                    <div className="space-y-2">
                                        <div className="h-4 bg-muted rounded-full overflow-hidden relative">
                                            <div
                                                className={cn(
                                                    "h-full transition-all duration-500 rounded-full",
                                                    "bg-gradient-to-r from-primary via-primary/90 to-accent"
                                                )}
                                                style={{ width: `${progress}%` }}
                                            />
                                            {isGenerating && (
                                                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
                                            )}
                                        </div>
                                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                                            <span>{Math.round(progress)}% 完成</span>
                                            {isGenerating && (
                                                <span className="flex items-center gap-1">
                                                    <Loader2 className="h-3 w-3 animate-spin" />
                                                    正在生成...
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Panels grid */}
                            {panels.length === 0 ? (
                                <Card>
                                    <CardContent className="py-20 text-center">
                                        <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center mx-auto mb-6 ring-1 ring-primary/20">
                                            <Wand2 className="h-10 w-10 text-primary" />
                                        </div>
                                        <h3 className="text-lg font-semibold mb-2">还没有分镜</h3>
                                        <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                                            请先完成故事解析和分镜编辑
                                        </p>
                                        <Link href={`/projects/${projectId}/story`}>
                                            <Button>
                                                <BookText className="mr-2 h-4 w-4" />
                                                返回故事输入
                                            </Button>
                                        </Link>
                                    </CardContent>
                                </Card>
                            ) : (
                                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                                    {panels.map((panel, index) => {
                                        const statusConfig = PANEL_STATUS_CONFIG[panel.status as keyof typeof PANEL_STATUS_CONFIG];
                                        const hasImage = !!panel.imageUrl;
                                        const isGeneratingThis = isGenerating && !hasImage && index < completedCount + 1;
                                        const isRegeneratingThis = regeneratingPanel === panel.id;

                                        return (
                                            <Card
                                                key={panel.id}
                                                className={cn(
                                                    "overflow-hidden transition-all hover:shadow-lg relative",
                                                    (isGeneratingThis || isRegeneratingThis) && "ring-2 ring-primary shadow-xl"
                                                )}
                                            >
                                                {/* Panel image */}
                                                <div className="aspect-[4/3] bg-gradient-to-br from-muted to-muted/50 relative group">
                                                    {hasImage && !isRegeneratingThis ? (
                                                        <>
                                                            <img
                                                                src={panel.imageUrl}
                                                                alt={`Panel ${index + 1}`}
                                                                className="w-full h-full object-cover"
                                                            />
                                                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                                                            {/* Regenerate button on hover */}
                                                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                                                                <Button
                                                                    size="sm"
                                                                    variant="secondary"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        regenerateSinglePanel(panel.id);
                                                                    }}
                                                                    disabled={isRegeneratingThis || isGenerating}
                                                                    className="shadow-lg"
                                                                >
                                                                    <RotateCcw className="h-3 w-3 mr-1" />
                                                                    重新生成
                                                                </Button>
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <div className="absolute inset-0 flex items-center justify-center">
                                                            {isGeneratingThis || isRegeneratingThis ? (
                                                                <div className="text-center">
                                                                    <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-3" />
                                                                    <span className="text-sm font-medium text-foreground">
                                                                        {isRegeneratingThis ? "重新生成中..." : "生成中..."}
                                                                    </span>
                                                                    <div className="mt-2 text-xs text-muted-foreground">
                                                                        分镜 {index + 1}
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <div className="text-center">
                                                                    <Wand2 className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                                                                    <span className="text-sm text-muted-foreground">待生成</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}

                                                    {/* Panel number badge */}
                                                    <div className="absolute top-3 left-3 h-7 w-7 rounded-lg bg-black/70 backdrop-blur-sm text-white flex items-center justify-center text-xs font-bold shadow-lg">
                                                        {index + 1}
                                                    </div>

                                                    {/* Status icon */}
                                                    {hasImage && (
                                                        <div className="absolute top-3 right-3">
                                                            {panel.status === "APPROVED" ? (
                                                                <div className="h-7 w-7 rounded-lg bg-green-500 flex items-center justify-center shadow-lg">
                                                                    <CheckCircle className="h-4 w-4 text-white" />
                                                                </div>
                                                            ) : panel.status === "REJECTED" ? (
                                                                <div className="h-7 w-7 rounded-lg bg-red-500 flex items-center justify-center shadow-lg">
                                                                    <XCircle className="h-4 w-4 text-white" />
                                                                </div>
                                                            ) : (
                                                                <div className="h-7 w-7 rounded-lg bg-blue-500 flex items-center justify-center shadow-lg">
                                                                    <CheckCircle className="h-4 w-4 text-white" />
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Panel info */}
                                                <CardContent className="p-4 space-y-2">
                                                    <p className="text-sm font-medium line-clamp-2 leading-snug">{panel.action}</p>
                                                    {panel.dialogue && (
                                                        <p className="text-xs text-muted-foreground italic line-clamp-1">
                                                            "{panel.dialogue}"
                                                        </p>
                                                    )}
                                                    <div className="flex items-center justify-between pt-2 border-t">
                                                        <div className="flex items-center gap-2">
                                                            {hasImage && !isRegeneratingThis ? (
                                                                <Badge variant="outline" className="text-xs">
                                                                    <CheckCircle className="h-3 w-3 mr-1" />
                                                                    已生成
                                                                </Badge>
                                                            ) : (
                                                                <Badge variant="outline" className="text-xs">
                                                                    <Clock className="h-3 w-3 mr-1" />
                                                                    {isRegeneratingThis ? "重新生成中" : "待生成"}
                                                                </Badge>
                                                            )}
                                                            {panel.status && statusConfig && (
                                                                <Badge variant="secondary" className="text-xs">
                                                                    {statusConfig.label}
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        {hasImage && !isRegeneratingThis && (
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                onClick={() => regenerateSinglePanel(panel.id)}
                                                                disabled={isRegeneratingThis || isGenerating}
                                                                className="h-6 text-xs"
                                                            >
                                                                <RotateCcw className="h-3 w-3 mr-1" />
                                                                重新生成
                                                            </Button>
                                                        )}
                                                    </div>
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
