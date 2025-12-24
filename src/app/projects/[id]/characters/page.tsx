"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Card, CardHeader, CardTitle, CardDescription, CardContent, Badge } from "@/components/ui";
import { Header, Sidebar, PageContainer, PageHeader, Breadcrumb } from "@/components/layout";
import { Users, Loader2, Check, Wand2, AlertCircle, BookText, LayoutGrid, Sparkles, Download, Maximize2 } from "lucide-react";

interface CharactersPageProps {
    params: Promise<{ id: string }>;
}

export default function CharactersPage({ params }: CharactersPageProps) {
    const router = useRouter();
    const [projectId, setProjectId] = useState<string>("");
    const [isLoading, setIsLoading] = useState(true);
    const [project, setProject] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);
    const [generatingRef, setGeneratingRef] = useState<string | null>(null);
    const [expandedImage, setExpandedImage] = useState<string | null>(null);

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
                setError("加载项目失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId]);

    async function handleGenerateReference(characterId: string) {
        setGeneratingRef(characterId);
        setError(null);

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

            // Refresh project data
            const projectRes = await fetch(`/api/projects/${projectId}`);
            const data = await projectRes.json();
            setProject(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : "生成失败");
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
        } catch (err) {
            setError("确认失败");
        }
    }

    function handleContinue() {
        router.push(`/projects/${projectId}/storyboard`);
    }

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    const characters = project?.characters || [];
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
            <Header showNewProject={true} projectName={project?.name} projectStatus={project?.status} />

            <div className="flex flex-1 overflow-hidden">
                <Sidebar projectId={projectId} steps={sidebarSteps} />

                <main className="flex-1 overflow-y-auto">
                    <div className="py-8">
                        <PageContainer maxWidth="4xl">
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

                    {error && (
                                <div className="mb-6 p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-start gap-3">
                                    <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                                    <div className="flex-1">
                                        <p className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>
                                    </div>
                        </div>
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
                        <div className="space-y-6">
                            {characters.map((character: any) => (
                                <Card key={character.id}>
                                    <CardHeader>
                                        <div className="flex items-start justify-between">
                                                    <div className="flex-1">
                                                        <CardTitle className="flex items-center gap-2 mb-1">
                                                    {character.name}
                                                    {character.isMain && (
                                                                <Badge variant="default" className="text-xs">
                                                                    主角
                                                                </Badge>
                                                            )}
                                                            {character.referenceImage?.isConfirmed && (
                                                                <Badge variant="success" className="text-xs">
                                                                    <Check className="h-3 w-3 mr-1" />
                                                                    已确认
                                                                </Badge>
                                                    )}
                                                </CardTitle>
                                                <CardDescription>{character.description}</CardDescription>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                                <div className="grid gap-6 lg:grid-cols-2">
                                            {/* Character details */}
                                                    <div className="space-y-4">
                                                <div>
                                                            <label className="text-sm font-medium text-muted-foreground mb-1 block">
                                                                外貌
                                                            </label>
                                                            <p className="text-sm bg-muted/50 p-3 rounded-lg">{character.appearance}</p>
                                                </div>
                                                <div>
                                                            <label className="text-sm font-medium text-muted-foreground mb-1 block">
                                                                服装
                                                            </label>
                                                            <p className="text-sm bg-muted/50 p-3 rounded-lg">{character.clothing}</p>
                                                </div>
                                                <div>
                                                            <label className="text-sm font-medium text-muted-foreground mb-1 block">
                                                                配色
                                                            </label>
                                                            <p className="text-sm bg-muted/50 p-3 rounded-lg">{character.colors}</p>
                                                </div>
                                            </div>

                                            {/* Reference image */}
                                                    <div className="space-y-4">
                                                        <label className="text-sm font-medium text-muted-foreground block">
                                                            角色母图
                                                        </label>
                                                        <div className="relative group">
                                                            <div className="aspect-square rounded-xl bg-muted flex items-center justify-center overflow-hidden border-2 border-border">
                                                    {character.referenceImage?.imageUrl ? (
                                                                    <>
                                                        <img
                                                            src={character.referenceImage.imageUrl}
                                                            alt={character.name}
                                                            className="w-full h-full object-cover"
                                                        />
                                                                        <button
                                                                            onClick={() =>
                                                                                setExpandedImage(
                                                                                    expandedImage === character.id ? null : character.id
                                                                                )
                                                                            }
                                                                            className="absolute inset-0 bg-black/0 hover:bg-black/10 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100"
                                                                        >
                                                                            <Maximize2 className="h-6 w-6 text-white" />
                                                                        </button>
                                                                    </>
                                                    ) : (
                                                        <div className="text-center p-4">
                                                                        <Wand2 className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                                                                        <p className="text-sm text-muted-foreground">生成角色标准形象</p>
                                                        </div>
                                                    )}
                                                            </div>
                                                </div>

                                                <div className="flex gap-2">
                                                    <Button
                                                        variant="outline"
                                                        className="flex-1"
                                                        onClick={() => handleGenerateReference(character.id)}
                                                        disabled={generatingRef === character.id}
                                                    >
                                                        {generatingRef === character.id ? (
                                                            <>
                                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                                生成中...
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Wand2 className="mr-2 h-4 w-4" />
                                                                {character.referenceImage ? "重新生成" : "生成母图"}
                                                            </>
                                                        )}
                                                    </Button>
                                                    {character.referenceImage && !character.referenceImage.isConfirmed && (
                                                                <Button className="flex-1" onClick={() => handleConfirmReference(character.id)}>
                                                            <Check className="mr-2 h-4 w-4" />
                                                            确认使用
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}

                            {!allConfirmed && (
                                        <div className="p-4 rounded-lg bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 text-center">
                                            <p className="text-sm text-yellow-800 dark:text-yellow-200">
                                    请为所有角色生成并确认母图后继续
                                </p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Image modal */}
                            {expandedImage && (
                                <div
                                    className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
                                    onClick={() => setExpandedImage(null)}
                                >
                                    <div className="relative max-w-4xl max-h-[90vh]">
                                        {characters
                                            .find((c: any) => c.id === expandedImage)
                                            ?.referenceImage?.imageUrl && (
                                            <img
                                                src={characters.find((c: any) => c.id === expandedImage)?.referenceImage.imageUrl}
                                                alt={characters.find((c: any) => c.id === expandedImage)?.name}
                                                className="max-w-full max-h-[90vh] object-contain rounded-lg"
                                                onClick={(e) => e.stopPropagation()}
                                            />
                                        )}
                                    </div>
                        </div>
                    )}
                        </PageContainer>
                </div>
            </main>
            </div>
        </div>
    );
}
