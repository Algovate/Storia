"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Card, CardHeader, CardTitle, CardDescription, CardContent, Textarea, Input } from "@/components/ui";
import { ArrowLeft, LayoutGrid, Loader2, GripVertical, Camera, MessageCircle, Heart, Save } from "lucide-react";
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

    function handlePanelChange(panelId: string, field: string, value: string) {
        setPanels(prev =>
            prev.map(p =>
                p.id === panelId ? { ...p, [field]: value } : p
            )
        );
    }

    async function handleSavePanel(panelId: string) {
        const panel = panels.find(p => p.id === panelId);
        if (!panel) return;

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
        }
    }

    function handleContinue() {
        router.push(`/projects/${projectId}/generate`);
    }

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
                        <Button onClick={handleContinue}>
                            开始生成
                        </Button>
                    </div>
                </div>
            </header>

            {/* Main content */}
            <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="max-w-5xl mx-auto">
                    <div className="mb-8">
                        <h2 className="text-2xl font-bold flex items-center gap-2">
                            <LayoutGrid className="h-6 w-6 text-primary-500" />
                            分镜编辑
                        </h2>
                        <p className="mt-2 text-muted-foreground">
                            调整分镜设置，包括镜头类型、动作描述、情绪和台词
                        </p>
                    </div>

                    {panels.length === 0 ? (
                        <Card>
                            <CardContent className="py-12 text-center">
                                <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                                    <LayoutGrid className="h-8 w-8 text-muted-foreground" />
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
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {panels.map((panel, index) => (
                                <Card
                                    key={panel.id}
                                    className={`transition-all ${editingPanel === panel.id ? 'ring-2 ring-primary-500' : ''}`}
                                >
                                    <CardHeader className="pb-2">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <div className="flex items-center justify-center h-6 w-6 rounded-full bg-muted text-xs font-medium">
                                                    {index + 1}
                                                </div>
                                                <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab" />
                                            </div>
                                            {editingPanel === panel.id ? (
                                                <Button size="sm" onClick={() => handleSavePanel(panel.id)}>
                                                    <Save className="h-3 w-3 mr-1" />
                                                    保存
                                                </Button>
                                            ) : (
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => setEditingPanel(panel.id)}
                                                >
                                                    编辑
                                                </Button>
                                            )}
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-3">
                                        {/* Panel image placeholder */}
                                        <div className="aspect-[4/3] rounded-lg bg-muted flex items-center justify-center">
                                            {panel.imageUrl ? (
                                                <img
                                                    src={panel.imageUrl}
                                                    alt={`Panel ${index + 1}`}
                                                    className="w-full h-full object-cover rounded-lg"
                                                />
                                            ) : (
                                                <span className="text-sm text-muted-foreground">待生成</span>
                                            )}
                                        </div>

                                        {/* Action */}
                                        <div>
                                            <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                                                <Camera className="h-3 w-3" />
                                                动作
                                            </label>
                                            {editingPanel === panel.id ? (
                                                <Textarea
                                                    value={panel.action}
                                                    onChange={(e) => handlePanelChange(panel.id, "action", e.target.value)}
                                                    className="mt-1 min-h-[60px] text-sm"
                                                />
                                            ) : (
                                                <p className="text-sm mt-1 line-clamp-2">{panel.action}</p>
                                            )}
                                        </div>

                                        {/* Camera & Emotion */}
                                        <div className="grid grid-cols-2 gap-2">
                                            <div>
                                                <label className="text-xs font-medium text-muted-foreground">镜头</label>
                                                {editingPanel === panel.id ? (
                                                    <select
                                                        value={panel.cameraType || ""}
                                                        onChange={(e) => handlePanelChange(panel.id, "cameraType", e.target.value)}
                                                        className="w-full mt-1 h-8 rounded-md border text-xs px-2"
                                                    >
                                                        <option value="">选择镜头</option>
                                                        {CAMERA_TYPES.map(ct => (
                                                            <option key={ct.value} value={ct.value}>{ct.label}</option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    <p className="text-sm mt-1">
                                                        {CAMERA_TYPES.find(c => c.value === panel.cameraType)?.label || "-"}
                                                    </p>
                                                )}
                                            </div>
                                            <div>
                                                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                                                    <Heart className="h-3 w-3" />
                                                    情绪
                                                </label>
                                                {editingPanel === panel.id ? (
                                                    <select
                                                        value={panel.emotion || ""}
                                                        onChange={(e) => handlePanelChange(panel.id, "emotion", e.target.value)}
                                                        className="w-full mt-1 h-8 rounded-md border text-xs px-2"
                                                    >
                                                        <option value="">选择情绪</option>
                                                        {EMOTIONS.map(em => (
                                                            <option key={em.value} value={em.value}>
                                                                {em.emoji} {em.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    <p className="text-sm mt-1">
                                                        {EMOTIONS.find(e => e.value === panel.emotion)?.label || "-"}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        {/* Dialogue */}
                                        <div>
                                            <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                                                <MessageCircle className="h-3 w-3" />
                                                台词
                                            </label>
                                            {editingPanel === panel.id ? (
                                                <Input
                                                    value={panel.dialogue || ""}
                                                    onChange={(e) => handlePanelChange(panel.id, "dialogue", e.target.value)}
                                                    placeholder="（可选）"
                                                    className="mt-1 text-sm"
                                                />
                                            ) : (
                                                <p className="text-sm mt-1 text-muted-foreground">
                                                    {panel.dialogue || "（无台词）"}
                                                </p>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}

                    {panels.length > 0 && (
                        <div className="flex justify-end mt-8">
                            <Button onClick={handleContinue} size="lg">
                                开始生成漫画
                            </Button>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
