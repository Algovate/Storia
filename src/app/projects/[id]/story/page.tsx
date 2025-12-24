"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Textarea, Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui";
import { ArrowLeft, Sparkles, Loader2, BookOpen, Check, AlertCircle } from "lucide-react";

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

    // Resolve params
    useEffect(() => {
        params.then(p => setProjectId(p.id));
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
                            <span>返回项目</span>
                        </Link>
                        <div className="h-4 w-px bg-border" />
                        <h1 className="font-semibold">{project?.name}</h1>
                    </div>
                </div>
            </header>

            {/* Main content */}
            <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="max-w-4xl mx-auto">
                    <div className="mb-8">
                        <h2 className="text-2xl font-bold flex items-center gap-2">
                            <BookOpen className="h-6 w-6 text-primary-500" />
                            故事输入
                        </h2>
                        <p className="mt-2 text-muted-foreground">
                            输入或粘贴你的故事文本，AI 将自动解析为分镜
                        </p>
                    </div>

                    <div className="grid gap-6 lg:grid-cols-2">
                        {/* Input section */}
                        <Card>
                            <CardHeader>
                                <CardTitle>故事内容</CardTitle>
                                <CardDescription>
                                    支持中文故事，建议 500-2000 字
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Textarea
                                    value={storyText}
                                    onChange={(e) => setStoryText(e.target.value)}
                                    placeholder={`例如：

在一间安静的小屋里，天花板上挂着许多灯泡。它们每天一到晚上就亮起来，把屋子照得亮堂堂的。

可在角落里，有一颗小灯泡却常常假装自己睡着了...`}
                                    className="min-h-[400px] font-mono text-sm"
                                    disabled={isParsing}
                                />

                                <div className="flex items-center justify-between mt-4">
                                    <span className="text-sm text-muted-foreground">
                                        {storyText.length} 字
                                    </span>
                                    <Button onClick={handleParse} disabled={isParsing || storyText.length < 10}>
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
                                </div>

                                {error && (
                                    <div className="mt-4 p-3 rounded-lg bg-red-50 text-red-600 text-sm flex items-center gap-2 dark:bg-red-900/20 dark:text-red-400">
                                        <AlertCircle className="h-4 w-4 shrink-0" />
                                        {error}
                                    </div>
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
                                        <div className="p-3 rounded-lg bg-green-50 text-green-600 text-sm flex items-center gap-2 dark:bg-green-900/20 dark:text-green-400">
                                            <Check className="h-4 w-4 shrink-0" />
                                            {parseResult.message}
                                        </div>

                                        {/* Characters */}
                                        <div>
                                            <h4 className="font-medium mb-2">识别的角色</h4>
                                            <div className="space-y-2">
                                                {parseResult.characters?.map((char: any) => (
                                                    <div key={char.id} className="p-3 rounded-lg bg-muted text-sm">
                                                        <div className="font-medium">{char.name}</div>
                                                        <div className="text-muted-foreground mt-1">{char.description}</div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Scenes summary */}
                                        <div>
                                            <h4 className="font-medium mb-2">场景概览</h4>
                                            <div className="space-y-2">
                                                {parseResult.story?.scenes?.map((scene: any, idx: number) => (
                                                    <div key={scene.id} className="p-3 rounded-lg bg-muted text-sm">
                                                        <div className="font-medium">场景 {idx + 1}: {scene.setting || "未知地点"}</div>
                                                        <div className="text-muted-foreground mt-1">{scene.description}</div>
                                                        <div className="text-xs text-muted-foreground mt-1">
                                                            {scene.panels?.length || 0} 个分镜
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        <Button onClick={handleContinue} className="w-full mt-4">
                                            继续设置角色
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center justify-center py-12 text-center">
                                        <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
                                            <Sparkles className="h-8 w-8 text-muted-foreground" />
                                        </div>
                                        <p className="text-muted-foreground">
                                            输入故事后点击"解析故事"<br />
                                            AI 将自动识别角色和分镜
                                        </p>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </main>
        </div>
    );
}
