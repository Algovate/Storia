"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button, Textarea, Card, CardHeader, CardTitle, CardDescription, CardContent, Badge } from "@/components/ui";
import { Header, Sidebar, PageContainer, PageHeader, Breadcrumb } from "@/components/layout";
import { Sparkles, Loader2, BookOpen, Check, AlertCircle, Users, MapPin, ChevronDown, ChevronUp, LayoutGrid, Download } from "lucide-react";

interface StoryPageProps {
    params: Promise<{ id: string }>;
}

export default function StoryPage({ params }: StoryPageProps) {
    const router = useRouter();
    const [projectId, setProjectId] = useState<string>("");
    const [storyText, setStoryText] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [isParsing, setIsParsing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [parseResult, setParseResult] = useState<any>(null);
    const [project, setProject] = useState<any>(null);
    const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
        characters: true,
        scenes: false,
    });

    // Resolve params
    useEffect(() => {
        params.then((p) => setProjectId(p.id));
    }, [params]);

    // Fetch project data
    useEffect(() => {
        if (!projectId) return;

        async function fetchProject() {
            setIsLoading(true);
            try {
                const res = await fetch(`/api/projects/${projectId}`);
                if (!res.ok) throw new Error("Failed to fetch project");
                const data = await res.json();
                setProject(data);
                if (data.story?.rawText) {
                    setStoryText(data.story.rawText);
                }
            } catch (err) {
                setError("加载项目失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId]);

    async function handleParse() {
        if (!storyText.trim() || storyText.length < 10) {
            setError("故事内容至少需要10个字符");
            return;
        }

        setIsParsing(true);
        setError(null);
        setParseResult(null);

        try {
            const res = await fetch(`/api/projects/${projectId}/story/parse`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ rawText: storyText }),
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "解析失败");
            }

            setParseResult(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : "解析故事失败");
        } finally {
            setIsParsing(false);
        }
    }

    function handleContinue() {
        router.push(`/projects/${projectId}/characters`);
    }

    const sidebarSteps = [
        {
            id: "story",
            title: "故事输入",
            description: "输入故事文本",
            icon: "BookOpen" as const,
            href: `/projects/${projectId}/story`,
            status: "current" as const,
        },
        {
            id: "characters",
            title: "角色确认",
            description: "生成角色母图",
            icon: "Users" as const,
            href: `/projects/${projectId}/characters`,
            status: parseResult ? ("pending" as const) : ("disabled" as const),
        },
        {
            id: "storyboard",
            title: "分镜编辑",
            description: "调整分镜设置",
            icon: "LayoutGrid" as const,
            href: `/projects/${projectId}/storyboard`,
            status: "disabled" as const,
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

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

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
                                    { label: "故事输入" },
                                ]}
                                className="mb-6"
                            />

                            <PageHeader
                                title="故事输入"
                                description="输入或粘贴你的故事文本，AI 将自动解析为分镜、识别角色和场景"
                                icon={BookOpen}
                            />

                            <div className="grid gap-6 lg:grid-cols-2">
                                {/* Input section */}
                                <Card>
                                    <CardHeader>
                                        <CardTitle>故事内容</CardTitle>
                                        <CardDescription>
                                            支持中文故事，建议 500-2000 字以获得最佳效果
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div className="relative">
                                            <Textarea
                                                value={storyText}
                                                onChange={(e) => setStoryText(e.target.value)}
                                                placeholder={`例如：

在一间安静的小屋里，天花板上挂着许多灯泡。它们每天一到晚上就亮起来，把屋子照得亮堂堂的。

可在角落里，有一颗小灯泡却常常假装自己睡着了...`}
                                                className="min-h-[400px] text-sm leading-relaxed"
                                                disabled={isParsing}
                                            />
                                            <div className="absolute bottom-3 right-3 text-xs text-muted-foreground bg-background/80 px-2 py-1 rounded">
                                                {storyText.length} 字
                                            </div>
                                        </div>

                                        {error && (
                                            <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-start gap-3">
                                                <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                                                <div className="flex-1">
                                                    <p className="text-sm font-medium text-red-600 dark:text-red-400">
                                                        {error}
                                                    </p>
                                                </div>
                                            </div>
                                        )}

                                        <Button
                                            onClick={handleParse}
                                            disabled={isParsing || storyText.length < 10}
                                            className="w-full"
                                            size="lg"
                                        >
                                            {isParsing ? (
                                                <>
                                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                    解析中...
                                                </>
                                            ) : (
                                                <>
                                                    <Sparkles className="mr-2 h-4 w-4" />
                                                    解析故事
                                                </>
                                            )}
                                        </Button>

                                        {storyText.length > 0 && storyText.length < 10 && (
                                            <p className="text-xs text-muted-foreground">
                                                至少需要 10 个字符才能解析
                                            </p>
                                        )}
                                    </CardContent>
                                </Card>

                                {/* Result section */}
                                <Card>
                                    <CardHeader>
                                        <CardTitle>解析结果</CardTitle>
                                        <CardDescription>
                                            AI 将识别角色、场景和分镜
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        {parseResult ? (
                                            <div className="space-y-4">
                                                <div className="p-4 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 flex items-start gap-3">
                                                    <Check className="h-5 w-5 text-green-600 dark:text-green-400 shrink-0 mt-0.5" />
                                                    <div className="flex-1">
                                                        <p className="text-sm font-medium text-green-600 dark:text-green-400">
                                                            解析成功
                                                        </p>
                                                        <p className="text-sm text-green-600/80 dark:text-green-400/80 mt-1">
                                                            {parseResult.message}
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Characters */}
                                                {parseResult.characters && parseResult.characters.length > 0 && (
                                                    <div>
                                                        <button
                                                            onClick={() =>
                                                                setExpandedSections({
                                                                    ...expandedSections,
                                                                    characters: !expandedSections.characters,
                                                                })
                                                            }
                                                            className="flex items-center justify-between w-full mb-3 text-sm font-medium"
                                                        >
                                                            <div className="flex items-center gap-2">
                                                                <Users className="h-4 w-4 text-primary" />
                                                                <span>识别的角色</span>
                                                                <Badge variant="secondary" className="ml-2">
                                                                    {parseResult.characters.length}
                                                                </Badge>
                                                            </div>
                                                            {expandedSections.characters ? (
                                                                <ChevronUp className="h-4 w-4" />
                                                            ) : (
                                                                <ChevronDown className="h-4 w-4" />
                                                            )}
                                                        </button>
                                                        {expandedSections.characters && (
                                                            <div className="space-y-2">
                                                                {parseResult.characters.map((char: any) => (
                                                                    <div
                                                                        key={char.id}
                                                                        className="p-3 rounded-lg bg-muted text-sm"
                                                                    >
                                                                        <div className="font-medium">{char.name}</div>
                                                                        <div className="text-muted-foreground mt-1">
                                                                            {char.description}
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                {/* Scenes summary */}
                                                {parseResult.story?.scenes && parseResult.story.scenes.length > 0 && (
                                                    <div>
                                                        <button
                                                            onClick={() =>
                                                                setExpandedSections({
                                                                    ...expandedSections,
                                                                    scenes: !expandedSections.scenes,
                                                                })
                                                            }
                                                            className="flex items-center justify-between w-full mb-3 text-sm font-medium"
                                                        >
                                                            <div className="flex items-center gap-2">
                                                                <MapPin className="h-4 w-4 text-primary" />
                                                                <span>场景概览</span>
                                                                <Badge variant="secondary" className="ml-2">
                                                                    {parseResult.story.scenes.length}
                                                                </Badge>
                                                            </div>
                                                            {expandedSections.scenes ? (
                                                                <ChevronUp className="h-4 w-4" />
                                                            ) : (
                                                                <ChevronDown className="h-4 w-4" />
                                                            )}
                                                        </button>
                                                        {expandedSections.scenes && (
                                                            <div className="space-y-2">
                                                                {parseResult.story.scenes.map((scene: any, idx: number) => (
                                                                    <div
                                                                        key={scene.id}
                                                                        className="p-3 rounded-lg bg-muted text-sm"
                                                                    >
                                                                        <div className="font-medium">
                                                                            场景 {idx + 1}: {scene.setting || "未知地点"}
                                                                        </div>
                                                                        <div className="text-muted-foreground mt-1">
                                                                            {scene.description}
                                                                        </div>
                                                                        <div className="text-xs text-muted-foreground mt-2">
                                                                            {scene.panels?.length || 0} 个分镜
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                <Button onClick={handleContinue} className="w-full mt-6" size="lg">
                                                    继续设置角色
                                                </Button>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center justify-center py-16 text-center">
                                                <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
                                                    <Sparkles className="h-8 w-8 text-muted-foreground" />
                                                </div>
                                                <p className="text-muted-foreground text-sm">
                                                    输入故事后点击"解析故事"
                                                    <br />
                                                    AI 将自动识别角色和分镜
                                                </p>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            </div>
                        </PageContainer>
                    </div>
                </main>
            </div>
        </div>
    );
}
