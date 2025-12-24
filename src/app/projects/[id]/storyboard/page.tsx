"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Card, CardHeader, CardTitle, CardDescription, CardContent, Textarea, Input, Badge } from "@/components/ui";
import { Header, Sidebar, PageContainer, PageHeader, Breadcrumb } from "@/components/layout";
import { LayoutGrid, Loader2, GripVertical, Camera, MessageCircle, Heart, Save, Edit2, X, BookText, Users, Sparkles, Download } from "lucide-react";
import { CAMERA_TYPES, EMOTIONS } from "@/lib/constants";

interface StoryboardPageProps {
    params: Promise<{ id: string }>;
}

export default function StoryboardPage({ params }: StoryboardPageProps) {
    const router = useRouter();
    const [projectId, setProjectId] = useState<string>("");
    const [isLoading, setIsLoading] = useState(true);
    const [project, setProject] = useState<any>(null);
    const [panels, setPanels] = useState<any[]>([]);
    const [editingPanel, setEditingPanel] = useState<string | null>(null);
    const [savingPanel, setSavingPanel] = useState<string | null>(null);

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

    function handlePanelChange(panelId: string, field: string, value: string) {
        setPanels((prev) => prev.map((p) => (p.id === panelId ? { ...p, [field]: value } : p)));
    }

    async function handleSavePanel(panelId: string) {
        const panel = panels.find((p) => p.id === panelId);
        if (!panel) return;

        setSavingPanel(panelId);
        try {
            await fetch(`/api/projects/${projectId}/panels/${panelId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: panel.action,
                    emotion: panel.emotion,
                    cameraType: panel.cameraType,
                    dialogue: panel.dialogue,
                }),
            });
            setEditingPanel(null);
        } catch (err) {
            console.error("Failed to save panel:", err);
        } finally {
            setSavingPanel(null);
        }
    }

    function handleContinue() {
        router.push(`/projects/${projectId}/generate`);
    }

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
                                action={
                                    panels.length > 0 && (
                                        <Button onClick={handleContinue} size="sm">
                                            开始生成
                                        </Button>
                                    )
                                }
                            />

                            {panels.length === 0 ? (
                                <Card>
                                    <CardContent className="py-16 text-center">
                                        <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                                            <LayoutGrid className="h-8 w-8 text-muted-foreground" />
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
                                <>
                                    <div className="mb-6 flex items-center justify-between">
                                        <p className="text-sm text-muted-foreground">
                                            共 {panels.length} 个分镜，可以点击编辑按钮调整设置
                                        </p>
                                    </div>

                                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                        {panels.map((panel, index) => {
                                            const isEditing = editingPanel === panel.id;
                                            const isSaving = savingPanel === panel.id;

                                            return (
                                                <Card
                                                    key={panel.id}
                                                    className={`transition-all ${
                                                        isEditing ? "ring-2 ring-primary shadow-lg" : ""
                                                    }`}
                                                >
                                                    <CardHeader className="pb-3">
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex items-center gap-2">
                                                                <Badge variant="outline" className="text-xs">
                                                                    #{index + 1}
                                                                </Badge>
                                                                <GripVertical className="h-4 w-4 text-muted-foreground" />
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
                                                    <CardContent className="space-y-3">
                                                        {/* Panel image placeholder */}
                                                        <div className="aspect-[4/3] rounded-lg bg-muted flex items-center justify-center border-2 border-dashed border-border overflow-hidden">
                                                            {panel.imageUrl ? (
                                                                <img
                                                                    src={panel.imageUrl}
                                                                    alt={`Panel ${index + 1}`}
                                                                    className="w-full h-full object-cover"
                                                                />
                                                            ) : (
                                                                <span className="text-sm text-muted-foreground">待生成</span>
                                                            )}
                                                        </div>

                                                        {/* Action */}
                                                        <div>
                                                            <label className="text-xs font-medium text-muted-foreground flex items-center gap-1 mb-1">
                                                                <Camera className="h-3 w-3" />
                                                                动作
                                                            </label>
                                                            {isEditing ? (
                                                                <Textarea
                                                                    value={panel.action}
                                                                    onChange={(e) => handlePanelChange(panel.id, "action", e.target.value)}
                                                                    className="min-h-[60px] text-sm"
                                                                    placeholder="描述这个分镜的动作..."
                                                                />
                                                            ) : (
                                                                <p className="text-sm line-clamp-2 bg-muted/50 p-2 rounded">{panel.action}</p>
                                                            )}
                                                        </div>

                                                        {/* Camera & Emotion */}
                                                        <div className="grid grid-cols-2 gap-2">
                                                            <div>
                                                                <label className="text-xs font-medium text-muted-foreground mb-1 block">镜头</label>
                                                                {isEditing ? (
                                                                    <select
                                                                        value={panel.cameraType || ""}
                                                                        onChange={(e) => handlePanelChange(panel.id, "cameraType", e.target.value)}
                                                                        className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm"
                                                                    >
                                                                        <option value="">选择镜头</option>
                                                                        {CAMERA_TYPES.map((ct) => (
                                                                            <option key={ct.value} value={ct.value}>
                                                                                {ct.label}
                                                                            </option>
                                                                        ))}
                                                                    </select>
                                                                ) : (
                                                                    <p className="text-sm bg-muted/50 p-2 rounded">
                                                                        {CAMERA_TYPES.find((c) => c.value === panel.cameraType)?.label || "-"}
                                                                    </p>
                                                                )}
                                                            </div>
                                                            <div>
                                                                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1 mb-1">
                                                                    <Heart className="h-3 w-3" />
                                                                    情绪
                                                                </label>
                                                                {isEditing ? (
                                                                    <select
                                                                        value={panel.emotion || ""}
                                                                        onChange={(e) => handlePanelChange(panel.id, "emotion", e.target.value)}
                                                                        className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm"
                                                                    >
                                                                        <option value="">选择情绪</option>
                                                                        {EMOTIONS.map((em) => (
                                                                            <option key={em.value} value={em.value}>
                                                                                {em.emoji} {em.label}
                                                                            </option>
                                                                        ))}
                                                                    </select>
                                                                ) : (
                                                                    <p className="text-sm bg-muted/50 p-2 rounded">
                                                                        {EMOTIONS.find((e) => e.value === panel.emotion)?.emoji}{" "}
                                                                        {EMOTIONS.find((e) => e.value === panel.emotion)?.label || "-"}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Dialogue */}
                                                        <div>
                                                            <label className="text-xs font-medium text-muted-foreground flex items-center gap-1 mb-1">
                                                                <MessageCircle className="h-3 w-3" />
                                                                台词
                                                            </label>
                                                            {isEditing ? (
                                                                <Input
                                                                    value={panel.dialogue || ""}
                                                                    onChange={(e) => handlePanelChange(panel.id, "dialogue", e.target.value)}
                                                                    placeholder="（可选）"
                                                                    className="text-sm"
                                                                />
                                                            ) : (
                                                                <p className="text-sm text-muted-foreground bg-muted/50 p-2 rounded italic">
                                                                    {panel.dialogue || "（无台词）"}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            );
                                        })}
                                    </div>

                                    {panels.length > 0 && (
                                        <div className="flex justify-end mt-8">
                                            <Button onClick={handleContinue} size="lg">
                                                开始生成漫画
                                            </Button>
                                        </div>
                                    )}
                                </>
                            )}
                        </PageContainer>
                    </div>
                </main>
            </div>
        </div>
    );
}
