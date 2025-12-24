"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Card, CardHeader, CardTitle, CardDescription, CardContent, Textarea, Input, Badge, ToastContainer, useToast, Skeleton } from "@/components/ui";
import { Header, Sidebar, PageContainer, PageHeader, Breadcrumb } from "@/components/layout";
import { LayoutGrid, Loader2, Camera, MessageCircle, Heart, Save, Edit2, X, BookText, Users, Sparkles, Download, Check, ArrowRight, SaveAll, RotateCcw, AlertTriangle } from "lucide-react";
import { CAMERA_TYPES, EMOTIONS } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface StoryboardPageProps {
    params: Promise<{ id: string }>;
}

export default function StoryboardPage({ params }: StoryboardPageProps) {
    const router = useRouter();
    const [projectId, setProjectId] = useState<string>("");
    const [isLoading, setIsLoading] = useState(true);
    const [project, setProject] = useState<any>(null);
    const [panels, setPanels] = useState<any[]>([]);
    const [originalPanels, setOriginalPanels] = useState<any[]>([]);
    const [editingPanel, setEditingPanel] = useState<string | null>(null);
    const [savingPanel, setSavingPanel] = useState<string | null>(null);
    const [isBatchSaving, setIsBatchSaving] = useState(false);
    const [isRegenerating, setIsRegenerating] = useState(false);
    const toast = useToast();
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
                const fetchedPanels = data.panels || [];
                setPanels(fetchedPanels);
                setOriginalPanels(JSON.parse(JSON.stringify(fetchedPanels))); // Deep copy
            } catch (err) {
                toastRef.current.error("加载项目失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId]);

    function handlePanelChange(panelId: string, field: string, value: string) {
        setPanels((prev) => prev.map((p) => (p.id === panelId ? { ...p, [field]: value } : p)));
    }

    async function handleSavePanel(panelId: string) {
        const panel = panels.find((p) => p.id === panelId);
        if (!panel) return;

        setSavingPanel(panelId);
        try {
            const res = await fetch(`/api/projects/${projectId}/panels/${panelId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: panel.action,
                    emotion: panel.emotion,
                    cameraType: panel.cameraType,
                    dialogue: panel.dialogue,
                }),
            });

            if (!res.ok) {
                throw new Error("保存失败");
            }

            // Update original panels
            setOriginalPanels((prev) => prev.map((p) => (p.id === panelId ? { ...panel } : p)));
            setEditingPanel(null);
            toastRef.current.success("分镜已保存");
        } catch (err) {
            toastRef.current.error("保存分镜失败，请稍后重试");
        } finally {
            setSavingPanel(null);
        }
    }

    async function handleBatchSave() {
        const changedPanels = panels.filter((panel, index) => {
            const original = originalPanels[index];
            if (!original) return true;
            return (
                panel.action !== original.action ||
                panel.emotion !== original.emotion ||
                panel.cameraType !== original.cameraType ||
                panel.dialogue !== original.dialogue
            );
        });

        if (changedPanels.length === 0) {
            toastRef.current.info("没有需要保存的更改");
            return;
        }

        setIsBatchSaving(true);
        let successCount = 0;
        let failCount = 0;

        for (const panel of changedPanels) {
            try {
                const res = await fetch(`/api/projects/${projectId}/panels/${panel.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        action: panel.action,
                        emotion: panel.emotion,
                        cameraType: panel.cameraType,
                        dialogue: panel.dialogue,
                    }),
                });

                if (res.ok) {
                    successCount++;
                } else {
                    failCount++;
                }
            } catch (err) {
                failCount++;
            }
        }

        // Refresh original panels
        const res = await fetch(`/api/projects/${projectId}`);
        const data = await res.json();
        setOriginalPanels(JSON.parse(JSON.stringify(data.panels || [])));

        setIsBatchSaving(false);
        setEditingPanel(null);

        if (successCount > 0) {
            toastRef.current.success(`已保存 ${successCount} 个分镜${failCount > 0 ? `，${failCount} 个失败` : ""}`);
        } else {
            toastRef.current.error("批量保存失败");
        }
    }

    async function handleRegeneratePanels() {
        if (!project?.story?.rawText) {
            toastRef.current.error("无法重新生成：缺少故事文本");
            return;
        }

        if (!confirm("重新解析故事将删除所有现有分镜和角色，是否继续？")) {
            return;
        }

        setIsRegenerating(true);
        try {
            const res = await fetch(`/api/projects/${projectId}/story/parse`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ rawText: project.story.rawText }),
            });

            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.error || "重新解析失败");
            }

            const data = await res.json();
            
            // Refresh project data
            const projectRes = await fetch(`/api/projects/${projectId}`);
            const projectData = await projectRes.json();
            setProject(projectData);
            const fetchedPanels = projectData.panels || [];
            setPanels(fetchedPanels);
            setOriginalPanels(JSON.parse(JSON.stringify(fetchedPanels)));
            
            toastRef.current.success("分镜已重新生成");
        } catch (err) {
            toastRef.current.error(err instanceof Error ? err.message : "重新生成分镜失败");
        } finally {
            setIsRegenerating(false);
        }
    }

    function handleContinue() {
        // Check if there are unsaved changes
        const hasUnsavedChanges = panels.some((panel, index) => {
            const original = originalPanels[index];
            if (!original) return false;
            return (
                panel.action !== original.action ||
                panel.emotion !== original.emotion ||
                panel.cameraType !== original.cameraType ||
                panel.dialogue !== original.dialogue
            );
        });

        if (hasUnsavedChanges) {
            if (confirm("有未保存的更改，是否先保存再继续？")) {
                handleBatchSave().then(() => {
                    router.push(`/projects/${projectId}/generate`);
                });
            } else {
                router.push(`/projects/${projectId}/generate`);
            }
        } else {
        router.push(`/projects/${projectId}/generate`);
        }
    }

    // Calculate statistics
    const unsavedCount = panels.filter((panel, index) => {
        const original = originalPanels[index];
        if (!original) return false;
        return (
            panel.action !== original.action ||
            panel.emotion !== original.emotion ||
            panel.cameraType !== original.cameraType ||
            panel.dialogue !== original.dialogue
        );
    }).length;

    const completedCount = panels.filter((p) => p.cameraType && p.emotion).length;
    const completionRate = panels.length > 0 ? Math.round((completedCount / panels.length) * 100) : 0;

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
            status: "current" as const,
        },
        {
            id: "generate",
            title: "生成漫画",
            description: "开始生成",
            icon: "Sparkles" as const,
            href: `/projects/${projectId}/generate`,
            status: panels.length > 0 ? ("pending" as const) : ("disabled" as const),
        },
        {
            id: "export",
            title: "导出",
            description: "下载作品",
            icon: "Download" as const,
            href: `/projects/${projectId}/export`,
            status: "disabled" as const,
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
                                    { label: "分镜编辑" },
                                ]}
                                className="mb-6"
                            />

                            <PageHeader
                                title="分镜编辑"
                                description="调整分镜设置，包括镜头类型、动作描述、情绪和台词"
                                icon={LayoutGrid}
                            />

                            {panels.length === 0 ? (
                                <Card>
                                    <CardContent className="py-20 text-center">
                                        <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center mx-auto mb-6 ring-1 ring-primary/20">
                                            <LayoutGrid className="h-10 w-10 text-primary" />
                                        </div>
                                        <h3 className="text-lg font-semibold mb-2">还没有分镜</h3>
                                        <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                                            请先完成故事解析，系统会自动生成分镜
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
                                <>
                                    {/* Status check card */}
                                    {(() => {
                                        const hasConfirmedCharacters = project?.characters?.some((c: any) => c.referenceImage?.isConfirmed);
                                        const generatedPanelsCount = panels.filter((p) => p.imageUrl).length;
                                        const totalPanelsCount = panels.length;
                                        const allPanelsGenerated = generatedPanelsCount === totalPanelsCount && totalPanelsCount > 0;

                                        if (!hasConfirmedCharacters) {
                                            return (
                                                <Card className="mb-6 border-yellow-500/30 bg-yellow-50/50 dark:bg-yellow-900/10">
                                                    <CardContent className="py-4">
                                                        <div className="flex items-start gap-3">
                                                            <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 shrink-0 mt-0.5" />
                                                            <div className="flex-1">
                                                                <h4 className="font-semibold text-yellow-800 dark:text-yellow-200 mb-1">
                                                                    需要先确认角色
                                                                </h4>
                                                                <p className="text-sm text-yellow-700 dark:text-yellow-300 mb-3">
                                                                    生成分镜图像需要先确认主要角色的参考图像。请前往"角色确认"页面完成角色设置。
                                                                </p>
                                                                <Link href={`/projects/${projectId}/characters`}>
                                                                    <Button size="sm" variant="outline" className="border-yellow-500/30">
                                                                        <Users className="mr-2 h-3 w-3" />
                                                                        前往角色确认
                                                                    </Button>
                                                                </Link>
                                                            </div>
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            );
                                        }

                                        if (!allPanelsGenerated && hasConfirmedCharacters) {
                                            return (
                                                <Card className="mb-6 border-blue-500/30 bg-blue-50/50 dark:bg-blue-900/10">
                                                    <CardContent className="py-4">
                                                        <div className="flex items-start gap-3">
                                                            <Sparkles className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                                                            <div className="flex-1">
                                                                <h4 className="font-semibold text-blue-800 dark:text-blue-200 mb-1">
                                                                    分镜图像待生成
                                                                </h4>
                                                                <p className="text-sm text-blue-700 dark:text-blue-300 mb-3">
                                                                    当前显示的是分镜设置。分镜图像需要在"生成漫画"页面生成。编辑完成后，点击"下一步：生成漫画"前往生成页面。
                                                                </p>
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-xs text-blue-600 dark:text-blue-400">
                                                                        已生成：{generatedPanelsCount} / {totalPanelsCount}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            );
                                        }

                                        return null;
                                    })()}

                                    {/* Summary bar */}
                                    <Card className="mb-6">
                                        <CardContent className="py-4">
                                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                                                <div className="flex items-center gap-6 flex-wrap">
                                                    <div>
                                                        <div className="text-2xl font-bold text-primary">{panels.length}</div>
                                                        <div className="text-xs text-muted-foreground">总分镜数</div>
                                                    </div>
                                                    <div className="h-12 w-px bg-border" />
                                                    <div>
                                                        <div className="text-2xl font-bold">{completedCount}</div>
                                                        <div className="text-xs text-muted-foreground">已完成设置</div>
                                                    </div>
                                                    <div className="h-12 w-px bg-border" />
                                                    <div>
                                                        <div className="text-2xl font-bold">{completionRate}%</div>
                                                        <div className="text-xs text-muted-foreground">完成度</div>
                                                    </div>
                                                    {unsavedCount > 0 && (
                                                        <>
                                                            <div className="h-12 w-px bg-border" />
                                                            <div>
                                                                <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                                                                    {unsavedCount}
                                                                </div>
                                                                <div className="text-xs text-muted-foreground">未保存</div>
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {unsavedCount > 0 && (
                                                        <Button
                                                            variant="outline"
                                                            onClick={handleBatchSave}
                                                            disabled={isBatchSaving}
                                                            size="lg"
                                                        >
                                                            {isBatchSaving ? (
                                                                <>
                                                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                                    保存中...
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <SaveAll className="mr-2 h-4 w-4" />
                                                                    保存所有更改
                                                                </>
                                                            )}
                                                        </Button>
                                                    )}
                                                    <Button onClick={handleContinue} size="lg">
                                                        <ArrowRight className="mr-2 h-4 w-4" />
                                                        下一步：生成漫画
                                                    </Button>
                                                </div>
                                            </div>
                                            {project?.story?.rawText && (
                                                <div className="mt-3 pt-3 border-t">
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={handleRegeneratePanels}
                                                        disabled={isRegenerating}
                                                        className="text-muted-foreground hover:text-foreground"
                                                    >
                                                        {isRegenerating ? (
                                                            <>
                                                                <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                                                                重新生成中...
                                                            </>
                                                        ) : (
                                                            <>
                                                                <RotateCcw className="mr-2 h-3 w-3" />
                                                                重新解析故事（将删除现有分镜）
                                                            </>
                                                        )}
                                                    </Button>
                                    </div>
                                            )}
                                        </CardContent>
                                    </Card>

                                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                                        {panels.map((panel, index) => {
                                            const isEditing = editingPanel === panel.id;
                                            const isSaving = savingPanel === panel.id;
                                            const original = originalPanels[index];
                                            const hasUnsavedChanges = original && (
                                                panel.action !== original.action ||
                                                panel.emotion !== original.emotion ||
                                                panel.cameraType !== original.cameraType ||
                                                panel.dialogue !== original.dialogue
                                            );

                                            return (
                                                <Card
                                                    key={panel.id}
                                                    className={cn(
                                                        "transition-all hover:shadow-lg",
                                                        isEditing && "ring-2 ring-primary shadow-xl",
                                                        hasUnsavedChanges && !isEditing && "ring-1 ring-yellow-500/50"
                                                    )}
                                                >
                                                    <CardHeader className="pb-3">
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex items-center gap-2">
                                                                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                                                                    <span className="text-sm font-bold text-primary">{index + 1}</span>
                                                                </div>
                                                                <span className="text-sm font-medium">分镜 {index + 1}</span>
                                                                {hasUnsavedChanges && !isEditing && (
                                                                    <Badge variant="outline" className="text-xs bg-yellow-50 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 border-yellow-500/30">
                                                                        未保存
                                                                </Badge>
                                                                )}
                                                            </div>
                                                            {isEditing ? (
                                                                <div className="flex gap-1">
                                                                    <Button
                                                                        size="sm"
                                                                        onClick={() => handleSavePanel(panel.id)}
                                                                        disabled={isSaving}
                                                                    >
                                                                        {isSaving ? (
                                                                            <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                                                                        ) : (
                                                                            <Save className="h-3 w-3 mr-1" />
                                                                        )}
                                                                        保存
                                                                    </Button>
                                                                    <Button
                                                                        size="sm"
                                                                        variant="ghost"
                                                                        onClick={() => setEditingPanel(null)}
                                                                    >
                                                                        <X className="h-3 w-3" />
                                                                    </Button>
                                                                </div>
                                                            ) : (
                                                                <Button
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    onClick={() => setEditingPanel(panel.id)}
                                                                >
                                                                    <Edit2 className="h-3 w-3 mr-1" />
                                                                    编辑
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </CardHeader>
                                                    <CardContent className="space-y-4">
                                                        {/* Panel image placeholder */}
                                                        <div className="aspect-[4/3] rounded-lg bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center border-2 border-dashed border-border overflow-hidden relative group">
                                                            {panel.imageUrl ? (
                                                                <>
                                                                <img
                                                                    src={panel.imageUrl}
                                                                    alt={`Panel ${index + 1}`}
                                                                    className="w-full h-full object-cover"
                                                                />
                                                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                                                                </>
                                                            ) : (
                                                                <div className="text-center">
                                                                    <LayoutGrid className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                                                                    <span className="text-xs text-muted-foreground">待生成</span>
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* Action */}
                                                        <div>
                                                            <label className="text-xs font-semibold text-foreground flex items-center gap-1.5 mb-2">
                                                                <Camera className="h-3.5 w-3.5 text-primary" />
                                                                动作描述
                                                            </label>
                                                            {isEditing ? (
                                                                <Textarea
                                                                    value={panel.action}
                                                                    onChange={(e) => handlePanelChange(panel.id, "action", e.target.value)}
                                                                    className="min-h-[80px] text-sm resize-none"
                                                                    placeholder="描述这个分镜的动作..."
                                                                />
                                                            ) : (
                                                                <div className="min-h-[60px] p-3 rounded-lg bg-muted/50 text-sm leading-relaxed">
                                                                    {panel.action || <span className="text-muted-foreground italic">（未设置）</span>}
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* Camera & Emotion */}
                                                        <div className="grid grid-cols-2 gap-3">
                                                            <div>
                                                                <label className="text-xs font-semibold text-foreground mb-2 block">镜头类型</label>
                                                                {isEditing ? (
                                                                    <select
                                                                        value={panel.cameraType || ""}
                                                                        onChange={(e) => handlePanelChange(panel.id, "cameraType", e.target.value)}
                                                                        className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm focus:ring-2 focus:ring-primary/20"
                                                                    >
                                                                        <option value="">选择镜头</option>
                                                                        {CAMERA_TYPES.map((ct) => (
                                                                            <option key={ct.value} value={ct.value}>
                                                                                {ct.label}
                                                                            </option>
                                                                        ))}
                                                                    </select>
                                                                ) : (
                                                                    <div className="p-2 rounded-lg bg-muted/50 text-sm min-h-[36px] flex items-center">
                                                                        {CAMERA_TYPES.find((c) => c.value === panel.cameraType)?.label || (
                                                                            <span className="text-muted-foreground italic">未设置</span>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div>
                                                                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5 mb-2">
                                                                    <Heart className="h-3.5 w-3.5 text-primary" />
                                                                    情绪
                                                                </label>
                                                                {isEditing ? (
                                                                    <select
                                                                        value={panel.emotion || ""}
                                                                        onChange={(e) => handlePanelChange(panel.id, "emotion", e.target.value)}
                                                                        className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm focus:ring-2 focus:ring-primary/20"
                                                                    >
                                                                        <option value="">选择情绪</option>
                                                                        {EMOTIONS.map((em) => (
                                                                            <option key={em.value} value={em.value}>
                                                                                {em.emoji} {em.label}
                                                                            </option>
                                                                        ))}
                                                                    </select>
                                                                ) : (
                                                                    <div className="p-2 rounded-lg bg-muted/50 text-sm min-h-[36px] flex items-center">
                                                                        {panel.emotion ? (
                                                                            <>
                                                                                <span className="mr-1.5">{EMOTIONS.find((e) => e.value === panel.emotion)?.emoji}</span>
                                                                                <span>{EMOTIONS.find((e) => e.value === panel.emotion)?.label}</span>
                                                                            </>
                                                                        ) : (
                                                                            <span className="text-muted-foreground italic">未设置</span>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Dialogue */}
                                                        <div>
                                                            <label className="text-xs font-semibold text-foreground flex items-center gap-1.5 mb-2">
                                                                <MessageCircle className="h-3.5 w-3.5 text-primary" />
                                                                台词
                                                            </label>
                                                            {isEditing ? (
                                                                <Input
                                                                    value={panel.dialogue || ""}
                                                                    onChange={(e) => handlePanelChange(panel.id, "dialogue", e.target.value)}
                                                                    placeholder="（可选）输入台词..."
                                                                    className="text-sm"
                                                                />
                                                            ) : (
                                                                <div className="p-3 rounded-lg bg-muted/50 text-sm min-h-[36px] flex items-center">
                                                                    {panel.dialogue ? (
                                                                        <span className="italic">"{panel.dialogue}"</span>
                                                                    ) : (
                                                                        <span className="text-muted-foreground italic">（无台词）</span>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* Status badges */}
                                                        {!isEditing && (
                                                            <div className="flex flex-wrap gap-2 pt-2 border-t">
                                                                {panel.cameraType && (
                                                                    <Badge variant="outline" className="text-xs">
                                                                        <Camera className="h-3 w-3 mr-1" />
                                                                        镜头已设置
                                                                    </Badge>
                                                                )}
                                                                {panel.emotion && (
                                                                    <Badge variant="outline" className="text-xs">
                                                                        <Heart className="h-3 w-3 mr-1" />
                                                                        情绪已设置
                                                                    </Badge>
                                                                )}
                                                                {panel.dialogue && (
                                                                    <Badge variant="outline" className="text-xs">
                                                                        <MessageCircle className="h-3 w-3 mr-1" />
                                                                        有台词
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                        )}
                                                    </CardContent>
                                                </Card>
                                            );
                                        })}
                                    </div>
                                </>
                            )}
                        </PageContainer>
                    </div>
                </main>
            </div>
        </div>
    );
}

