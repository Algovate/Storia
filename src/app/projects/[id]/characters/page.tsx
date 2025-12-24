"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Card, CardHeader, CardTitle, CardDescription, CardContent, Badge, ToastContainer, useToast } from "@/components/ui";
import { Header, Sidebar, PageContainer, PageHeader, Breadcrumb } from "@/components/layout";
import { Users, Loader2, Check, Wand2, AlertCircle, BookText, LayoutGrid, Sparkles, Download, Maximize2, ChevronDown, ChevronUp, X, ChevronLeft, ChevronRight, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

interface CharactersPageProps {
    params: Promise<{ id: string }>;
}

export default function CharactersPage({ params }: CharactersPageProps) {
    const router = useRouter();
    const [projectId, setProjectId] = useState<string>("");
    const [isLoading, setIsLoading] = useState(true);
    const [project, setProject] = useState<any>(null);
    const [generatingRef, setGeneratingRef] = useState<string | null>(null);
    const [expandedImage, setExpandedImage] = useState<string | null>(null);
    const [expandedInfo, setExpandedInfo] = useState<Record<string, boolean>>({});
    const [isBatchGenerating, setIsBatchGenerating] = useState(false);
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
            } catch (err) {
                toastRef.current.error("加载项目失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId]);

    async function handleGenerateReference(characterId: string) {
        setGeneratingRef(characterId);

        try {
            const res = await fetch(`/api/projects/${projectId}/characters/${characterId}/reference`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ regenerate: true }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "生成失败");
            }

            const result = await res.json();

            // Refresh project data
            const projectRes = await fetch(`/api/projects/${projectId}`);
            const data = await projectRes.json();
            setProject(data);

            // Show warning if panels were cleared
            if (result.panelsCleared > 0) {
                toast.warning(result.warning || `已清除 ${result.panelsCleared} 个已生成的分镜图像，需要在"生成漫画"页面重新生成。`);
            } else {
                toast.success("角色母图生成成功");
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "生成失败");
        } finally {
            setGeneratingRef(null);
        }
    }

    async function handleConfirmReference(characterId: string) {
        try {
            await fetch(`/api/projects/${projectId}/characters/${characterId}/reference`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ isConfirmed: true }),
            });

            // Refresh project data
            const res = await fetch(`/api/projects/${projectId}`);
            const data = await res.json();
            setProject(data);
            toast.success("角色已确认");
        } catch (err) {
            toast.error("确认失败");
        }
    }

    async function handleBatchGenerate() {
        const characters = project?.characters || [];
        const needsGeneration = characters.filter((c: any) => !c.referenceImage?.imageUrl);

        if (needsGeneration.length === 0) {
            toast.info("所有角色都已生成母图");
            return;
        }

        setIsBatchGenerating(true);
        let successCount = 0;
        let failCount = 0;

        for (const character of needsGeneration) {
            try {
                const res = await fetch(`/api/projects/${projectId}/characters/${character.id}/reference`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ regenerate: false }),
                });

                if (res.ok) {
                    successCount++;
                } else {
                    failCount++;
                }
            } catch (err) {
                failCount++;
            }

            // Refresh project data after each generation
            const projectRes = await fetch(`/api/projects/${projectId}`);
            const projectData = await projectRes.json();
            setProject(projectData);
        }

        setIsBatchGenerating(false);

        if (successCount > 0) {
            toast.success(`批量生成完成！成功 ${successCount} 个${failCount > 0 ? `，失败 ${failCount} 个` : ""}`);
        } else {
            toast.error("批量生成失败");
        }
    }

    async function handleBatchConfirm() {
        const characters = project?.characters || [];
        const needsConfirm = characters.filter((c: any) => c.referenceImage?.imageUrl && !c.referenceImage?.isConfirmed);

        if (needsConfirm.length === 0) {
            toast.info("所有角色都已确认");
            return;
        }

        let successCount = 0;
        let failCount = 0;

        for (const character of needsConfirm) {
            try {
                const res = await fetch(`/api/projects/${projectId}/characters/${character.id}/reference`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ isConfirmed: true }),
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

        // Refresh project data
        const projectRes = await fetch(`/api/projects/${projectId}`);
        const projectData = await projectRes.json();
        setProject(projectData);

        if (successCount > 0) {
            toast.success(`批量确认完成！成功 ${successCount} 个${failCount > 0 ? `，失败 ${failCount} 个` : ""}`);
        } else {
            toast.error("批量确认失败");
        }
    }

    function handleContinue() {
        router.push(`/projects/${projectId}/storyboard`);
    }

    function toggleInfo(characterId: string) {
        setExpandedInfo((prev) => ({
            ...prev,
            [characterId]: !prev[characterId],
        }));
    }

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    const characters = project?.characters || [];
    const confirmedCount = characters.filter((c: any) => c.referenceImage?.isConfirmed).length;
    const allConfirmed = characters.length > 0 && characters.every((c: any) => c.referenceImage?.isConfirmed);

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
            status: allConfirmed ? ("completed" as const) : ("current" as const),
        },
        {
            id: "storyboard",
            title: "分镜编辑",
            description: "调整分镜设置",
            icon: "LayoutGrid" as const,
            href: `/projects/${projectId}/storyboard`,
            status: allConfirmed ? ("pending" as const) : ("disabled" as const),
        },
        {
            id: "generate",
            title: "生成漫画",
            description: "开始生成",
            icon: "Sparkles" as const,
            href: `/projects/${projectId}/generate`,
            status: "disabled" as const,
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
                                    { label: "角色确认" },
                                ]}
                                className="mb-6"
                            />

                            <PageHeader
                                title="角色确认"
                                description="确认角色设定并生成角色母图，确保后续生成的一致性"
                                icon={Users}
                                action={
                                    allConfirmed && (
                                        <Button onClick={handleContinue} size="sm">
                                            继续到分镜编辑
                                        </Button>
                                    )
                                }
                            />

                            {/* Progress Bar and Batch Actions */}
                            {characters.length > 0 && (
                                <Card className="mb-6">
                                    <CardContent className="p-4">
                                        <div className="flex items-center justify-between mb-4">
                                    <div className="flex-1">
                                                <div className="flex items-center justify-between mb-2">
                                                    <span className="text-sm font-medium">确认进度</span>
                                                    <span className="text-sm text-muted-foreground">
                                                        {confirmedCount} / {characters.length}
                                                    </span>
                                                </div>
                                                <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                                                    <div
                                                        className="h-full bg-gradient-to-r from-primary to-primary/80 transition-all duration-500 rounded-full"
                                                        style={{ width: `${(confirmedCount / characters.length) * 100}%` }}
                                                    />
                                                </div>
                                    </div>
                        </div>
                                        <div className="flex gap-2 pt-2 border-t">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={handleBatchGenerate}
                                                disabled={isBatchGenerating || characters.every((c: any) => c.referenceImage?.imageUrl)}
                                            >
                                                {isBatchGenerating ? (
                                                    <>
                                                        <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                                                        批量生成中...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Zap className="mr-2 h-3 w-3" />
                                                        批量生成
                                                    </>
                                                )}
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={handleBatchConfirm}
                                                disabled={characters.every((c: any) => !c.referenceImage?.imageUrl || c.referenceImage?.isConfirmed)}
                                            >
                                                <Check className="mr-2 h-3 w-3" />
                                                批量确认
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                    )}

                    {characters.length === 0 ? (
                        <Card>
                                    <CardContent className="py-16 text-center">
                                <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                                    <Users className="h-8 w-8 text-muted-foreground" />
                                </div>
                                <p className="text-muted-foreground mb-4">
                                            还没有识别的角色
                                            <br />
                                    请先完成故事解析
                                </p>
                                <Link href={`/projects/${projectId}/story`}>
                                    <Button>返回故事输入</Button>
                                </Link>
                            </CardContent>
                        </Card>
                    ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {characters.map((character: any) => {
                                        const hasImage = !!character.referenceImage?.imageUrl;
                                        const isConfirmed = character.referenceImage?.isConfirmed;
                                        const isGenerating = generatingRef === character.id;
                                        const isExpanded = expandedInfo[character.id];

                                        return (
                                            <Card
                                                key={character.id}
                                                className={cn(
                                                    "overflow-hidden transition-all duration-300",
                                                    isConfirmed
                                                        ? "ring-2 ring-green-500/50 border-green-500/30"
                                                        : hasImage
                                                            ? "ring-2 ring-yellow-500/50 border-yellow-500/30"
                                                            : "border-border"
                                                )}
                                            >
                                                {/* Status Badge */}
                                                <div className="absolute top-3 right-3 z-10">
                                                    {isConfirmed ? (
                                                        <Badge className="bg-green-500 text-white">
                                                                    <Check className="h-3 w-3 mr-1" />
                                                                    已确认
                                                                </Badge>
                                                    ) : hasImage ? (
                                                        <Badge variant="outline" className="bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/30">
                                                            待确认
                                                        </Badge>
                                                    ) : null}
                                                </div>

                                                {/* Image Section - Takes up most of the card */}
                                                <div className="relative aspect-[4/5] bg-gradient-to-br from-muted/50 to-muted overflow-hidden">
                                                    {isGenerating ? (
                                                        <div className="absolute inset-0 flex items-center justify-center bg-muted/80">
                                                            <div className="text-center">
                                                                <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-3" />
                                                                <p className="text-sm text-muted-foreground">生成中...</p>
                                                </div>
                                            </div>
                                                    ) : hasImage ? (
                                                        character.referenceImage.thumbnailUrl ? (
                                                                    <>
                                                        <img
                                                            src={character.referenceImage.thumbnailUrl}
                                                            alt={character.name}
                                                            className="w-full h-full object-contain"
                                                        />
                                                                        <button
                                                                onClick={() => setExpandedImage(character.id)}
                                                                className="absolute inset-0 bg-black/0 hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 hover:opacity-100 group"
                                                            >
                                                                <Maximize2 className="h-8 w-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                                                                        </button>
                                                                    </>
                                                        ) : (
                                                            <div className="absolute inset-0 flex items-center justify-center bg-muted/50">
                                                                <div className="text-center p-6">
                                                                    <AlertCircle className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                                                                    <p className="text-sm text-muted-foreground">缩略图未生成</p>
                                                                    <Button
                                                                        variant="outline"
                                                                        size="sm"
                                                                        className="mt-3"
                                                                        onClick={() => handleGenerateReference(character.id)}
                                                                    >
                                                                        <Wand2 className="mr-2 h-3 w-3" />
                                                                        重新生成
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        )
                                                    ) : (
                                                        <div className="absolute inset-0 flex items-center justify-center">
                                                            <div className="text-center p-6">
                                                                <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
                                                                    <Wand2 className="h-8 w-8 text-muted-foreground" />
                                                                </div>
                                                                        <p className="text-sm text-muted-foreground">生成角色标准形象</p>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>

                                                <CardHeader className="pb-3">
                                                    <CardTitle className="flex items-center gap-2 text-lg">
                                                        {character.name}
                                                        {character.isMain && (
                                                            <Badge variant="default" className="text-xs">
                                                                主角
                                                            </Badge>
                                                        )}
                                                    </CardTitle>
                                                    {character.description && (
                                                        <CardDescription className="line-clamp-2">
                                                            {character.description}
                                                        </CardDescription>
                                                    )}
                                                </CardHeader>

                                                <CardContent className="space-y-4">
                                                    {/* Expandable Info Section */}
                                                    <div>
                                                        <button
                                                            onClick={() => toggleInfo(character.id)}
                                                            className="flex items-center justify-between w-full text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                                                        >
                                                            <span>角色详情</span>
                                                            {isExpanded ? (
                                                                <ChevronUp className="h-4 w-4" />
                                                            ) : (
                                                                <ChevronDown className="h-4 w-4" />
                                                            )}
                                                        </button>
                                                        {isExpanded && (
                                                            <div className="mt-3 space-y-3 pt-3 border-t">
                                                                <div>
                                                                    <label className="text-xs font-medium text-muted-foreground mb-1 block">
                                                                        外貌
                                                                    </label>
                                                                    <p className="text-xs bg-muted/50 p-2 rounded">{character.appearance}</p>
                                                                </div>
                                                                <div>
                                                                    <label className="text-xs font-medium text-muted-foreground mb-1 block">
                                                                        服装
                                                                    </label>
                                                                    <p className="text-xs bg-muted/50 p-2 rounded">{character.clothing}</p>
                                                                </div>
                                                                <div>
                                                                    <label className="text-xs font-medium text-muted-foreground mb-1 block">
                                                                        配色
                                                                    </label>
                                                                    <p className="text-xs bg-muted/50 p-2 rounded">{character.colors}</p>
                                                                </div>
                                                            </div>
                                                        )}
                                                </div>

                                                    {/* Action Buttons */}
                                                    <div className="flex gap-2 pt-2">
                                                    <Button
                                                        variant="outline"
                                                        className="flex-1"
                                                        onClick={() => handleGenerateReference(character.id)}
                                                            disabled={isGenerating}
                                                            size="sm"
                                                    >
                                                            {isGenerating ? (
                                                            <>
                                                                    <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                                                                    生成中
                                                            </>
                                                        ) : (
                                                            <>
                                                                    <Wand2 className="mr-2 h-3 w-3" />
                                                                    {hasImage ? "重新生成" : "生成"}
                                                            </>
                                                        )}
                                                        </Button>
                                                        {hasImage && !isConfirmed && (
                                                            <Button
                                                                className="flex-1"
                                                                onClick={() => handleConfirmReference(character.id)}
                                                                size="sm"
                                                            >
                                                                <Check className="mr-2 h-3 w-3" />
                                                                确认
                                                        </Button>
                                                    )}
                                                </div>
                                                </CardContent>
                                            </Card>
                                        );
                                    })}
                                            </div>
                            )}

                            {!allConfirmed && characters.length > 0 && (
                                <Card className="mt-6 border-yellow-500/30 bg-yellow-50/50 dark:bg-yellow-900/10">
                                    <CardContent className="p-4 text-center">
                                        <p className="text-sm text-yellow-800 dark:text-yellow-200">
                                            请为所有角色生成并确认母图后继续
                                        </p>
                                    </CardContent>
                                </Card>
                            )}

                            {/* Image Modal */}
                            {expandedImage && (() => {
                                const currentIndex = characters.findIndex((c: any) => c.id === expandedImage);
                                const currentCharacter = characters[currentIndex];
                                const hasPrev = currentIndex > 0;
                                const hasNext = currentIndex < characters.length - 1;

                                return (
                                    <div
                                        className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
                                    onClick={() => setExpandedImage(null)}
                                >
                                        <button
                                            onClick={() => setExpandedImage(null)}
                                            className="absolute top-4 right-4 h-10 w-10 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors z-10"
                                        >
                                            <X className="h-5 w-5 text-white" />
                                        </button>
                                        <div className="relative max-w-5xl max-h-[90vh]">
                                            {currentCharacter?.referenceImage?.imageUrl && (
                                                <>
                                                    <img
                                                        src={currentCharacter.referenceImage.imageUrl}
                                                        alt={currentCharacter.name}
                                                        className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
                                                onClick={(e) => e.stopPropagation()}
                                            />
                                                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/70 backdrop-blur-sm text-white px-4 py-2 rounded-lg text-sm">
                                                        {currentCharacter.name} - {currentIndex + 1} / {characters.length}
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                        {hasPrev && (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setExpandedImage(characters[currentIndex - 1].id);
                                                }}
                                                className="absolute left-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
                                            >
                                                <ChevronLeft className="h-6 w-6 text-white" />
                                            </button>
                                        )}
                                        {hasNext && (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setExpandedImage(characters[currentIndex + 1].id);
                                                }}
                                                className="absolute right-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
                                            >
                                                <ChevronRight className="h-6 w-6 text-white" />
                                            </button>
                                        )}
                                    </div>
                                );
                            })()}
                        </PageContainer>
                </div>
            </main>
            </div>
        </div>
    );
}
