"use client";

import { useState, useEffect, useRef, use } from "react";
import { useRouter } from "next/navigation";
import { Button, Textarea, Card, CardHeader, CardTitle, CardDescription, CardContent, Badge, ToastContainer, useToast, Skeleton } from "@/components/ui";
import { Header, Sidebar, PageContainer } from "@/components/layout";
import { SceneEditCard } from "@/components/project";
import { Sparkles, Loader2, BookOpen, Check, Users, MapPin, ChevronDown, ChevronUp, LayoutGrid, Download, FileText } from "lucide-react";
import type { Scene } from "@/types/project";
import { cn } from "@/lib/utils";
import { getEntityNavigationSteps } from "@/lib/navigation";

interface StoryPageProps {
    params: Promise<{ id: string }>;
}

export default function StoryPage({ params }: StoryPageProps) {
    const router = useRouter();
    const { id: projectId } = use(params);
    const [storyText, setStoryText] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [isParsing, setIsParsing] = useState(false);
    const [parseResult, setParseResult] = useState<any>(null);
    const [project, setProject] = useState<any>(null);
    const [scenes, setScenes] = useState<Scene[]>([]);
    const [originalScenes, setOriginalScenes] = useState<Scene[]>([]);
    const [editingScene, setEditingScene] = useState<string | null>(null);
    const [savingScene, setSavingScene] = useState<string | null>(null);
    const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
        characters: true,
        scenes: false,
    });
    const toast = useToast();
    const toastRef = useRef(toast);

    // Update ref when toast changes
    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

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
                toastRef.current.error("加载项目失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId]);

    async function handleParse() {
        if (!storyText.trim() || storyText.length < 10) {
            toast.error("故事内容至少需要10个字符");
            return;
        }

        setIsParsing(true);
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
            if (data.story?.scenes) {
                setScenes(data.story.scenes);
                setOriginalScenes(JSON.parse(JSON.stringify(data.story.scenes)));
            }
            toast.success("故事解析成功！");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "解析故事失败");
        } finally {
            setIsParsing(false);
        }
    }

    function handleContinue() {
        router.push(`/projects/${projectId}/characters`);
    }

    function handleSceneChange(sceneId: string, field: string, value: string | null) {
        setScenes((prev) =>
            prev.map((s) => (s.id === sceneId ? { ...s, [field]: value } : s))
        );
    }

    async function handleSaveScene(sceneId: string) {
        const scene = scenes.find((s) => s.id === sceneId);
        if (!scene) return;

        setSavingScene(sceneId);
        try {
            const res = await fetch(`/api/projects/${projectId}/scenes/${sceneId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    description: scene.description,
                    mood: scene.mood,
                    setting: scene.setting,
                }),
            });

            if (!res.ok) {
                throw new Error("保存失败");
            }

            setOriginalScenes((prev) => prev.map((s) => (s.id === sceneId ? { ...scene } : s)));
            setEditingScene(null);
            toastRef.current.success("场景已保存");
        } catch (err) {
            toastRef.current.error("保存场景失败，请稍后重试");
        } finally {
            setSavingScene(null);
        }
    }

    const wordCount = storyText.length;
    const recommendedMin = 500;
    const recommendedMax = 2000;
    const isRecommendedLength = wordCount >= recommendedMin && wordCount <= recommendedMax;

    const sidebarSteps = getEntityNavigationSteps(projectId, project || {});

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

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
                    <div className="py-4">
                        <PageContainer maxWidth="6xl">
                            {/* Compact header: Title and description */}
                            <div className="mb-4">
                                <div className="flex items-center gap-3">
                                    <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                                        <BookOpen className="h-5 w-5 text-primary" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <h1 className="text-xl font-semibold tracking-tight truncate">故事输入</h1>
                                        <p className="text-xs text-muted-foreground truncate">输入或粘贴你的故事文本，AI 将自动解析为分镜、识别角色和场景</p>
                                    </div>
                                </div>
                            </div>

                            <div className="grid gap-4 lg:grid-cols-2">
                                {/* Input section */}
                                <Card className="lg:sticky lg:top-24">
                                    <CardHeader>
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <CardTitle>故事内容</CardTitle>
                                                <CardDescription className="mt-1">
                                                    支持中文故事，建议 500-2000 字以获得最佳效果
                                                </CardDescription>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div className="relative">
                                            <Textarea
                                                value={storyText}
                                                onChange={(e) => setStoryText(e.target.value)}
                                                placeholder={`例如：

在一间安静的小屋里，天花板上挂着许多灯泡。它们每天一到晚上就亮起来，把屋子照得亮堂堂的。

可在角落里，有一颗小灯泡却常常假装自己睡着了...`}
                                                className={cn(
                                                    "min-h-[500px] text-sm leading-relaxed resize-none",
                                                    "focus:ring-2 focus:ring-primary/20"
                                                )}
                                                disabled={isParsing}
                                            />
                                            <div className={cn(
                                                "absolute bottom-4 right-4 flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-colors",
                                                isRecommendedLength
                                                    ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                                                    : wordCount < recommendedMin
                                                        ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
                                                        : "bg-muted text-muted-foreground"
                                            )}>
                                                <FileText className="h-3 w-3" />
                                                <span>{wordCount} 字</span>
                                            </div>
                                        </div>

                                        {/* Word count indicator */}
                                        {wordCount > 0 && (
                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className="text-muted-foreground">建议长度</span>
                                                    <span className={cn(
                                                        "font-medium",
                                                        isRecommendedLength ? "text-green-600 dark:text-green-400" : "text-muted-foreground"
                                                    )}>
                                                        {recommendedMin} - {recommendedMax} 字
                                                    </span>
                                                </div>
                                                <div className="h-2 bg-muted rounded-full overflow-hidden">
                                                    <div
                                                        className={cn(
                                                            "h-full transition-all duration-300 rounded-full",
                                                            isRecommendedLength
                                                                ? "bg-green-500"
                                                                : wordCount < recommendedMin
                                                                    ? "bg-yellow-500"
                                                                    : "bg-blue-500"
                                                        )}
                                                        style={{
                                                            width: `${Math.min((wordCount / recommendedMax) * 100, 100)}%`
                                                        }}
                                                    />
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
                                            <p className="text-xs text-center text-muted-foreground">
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
                                        {isParsing ? (
                                            <div className="space-y-4 py-8">
                                                <div className="flex items-center justify-center mb-4">
                                                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                                </div>
                                                <div className="space-y-3">
                                                    <Skeleton className="h-20 w-full" />
                                                    <Skeleton className="h-20 w-full" />
                                                    <Skeleton className="h-20 w-full" />
                                                </div>
                                            </div>
                                        ) : parseResult ? (
                                            <div className="space-y-6">
                                                {/* Success message */}
                                                <div className="p-4 rounded-lg bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border border-green-200 dark:border-green-800 flex items-start gap-3">
                                                    <div className="h-10 w-10 rounded-full bg-green-500 flex items-center justify-center shrink-0">
                                                        <Check className="h-5 w-5 text-white" />
                                                    </div>
                                                    <div className="flex-1">
                                                        <p className="text-sm font-semibold text-green-700 dark:text-green-300">
                                                            解析成功
                                                        </p>
                                                        <p className="text-sm text-green-600/80 dark:text-green-400/80 mt-1">
                                                            {parseResult.message}
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Statistics */}
                                                <div className="grid grid-cols-3 gap-3">
                                                    <div className="text-center p-3 rounded-lg bg-muted/50">
                                                        <div className="text-2xl font-bold text-primary">{parseResult.characters?.length || 0}</div>
                                                        <div className="text-xs text-muted-foreground mt-1">角色</div>
                                                    </div>
                                                    <div className="text-center p-3 rounded-lg bg-muted/50">
                                                        <div className="text-2xl font-bold text-primary">{parseResult.story?.scenes?.length || 0}</div>
                                                        <div className="text-xs text-muted-foreground mt-1">场景</div>
                                                    </div>
                                                    <div className="text-center p-3 rounded-lg bg-muted/50">
                                                        <div className="text-2xl font-bold text-primary">
                                                            {parseResult.story?.scenes?.reduce((acc: number, s: any) => acc + (s.panels?.length || 0), 0) || 0}
                                                        </div>
                                                        <div className="text-xs text-muted-foreground mt-1">分镜</div>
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
                                                            className="flex items-center justify-between w-full mb-3 text-sm font-semibold hover:text-primary transition-colors"
                                                        >
                                                            <div className="flex items-center gap-2">
                                                                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                                                                    <Users className="h-4 w-4 text-primary" />
                                                                </div>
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
                                                            <div className="grid gap-2">
                                                                {parseResult.characters.map((char: any) => (
                                                                    <Card key={char.id} variant="interactive" className="p-3">
                                                                        <div className="flex items-start gap-3">
                                                                            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                                                                                <Users className="h-5 w-5 text-primary" />
                                                                            </div>
                                                                            <div className="flex-1 min-w-0">
                                                                                <div className="font-semibold text-sm">{char.name}</div>
                                                                                <div className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                                                                    {char.description}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </Card>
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
                                                            className="flex items-center justify-between w-full mb-3 text-sm font-semibold hover:text-primary transition-colors"
                                                        >
                                                            <div className="flex items-center gap-2">
                                                                <div className="h-8 w-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                                                                    <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                                                                </div>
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
                                                                {(scenes.length > 0 ? scenes : parseResult.story.scenes || []).map((scene: any, idx: number) => {
                                                                    const isEditing = editingScene === scene.id;
                                                                    const isSaving = savingScene === scene.id;
                                                                    const original = originalScenes.find((s) => s.id === scene.id);
                                                                    const hasUnsavedChanges = original ? (
                                                                        scene.description !== original.description ||
                                                                        scene.mood !== original.mood ||
                                                                        scene.setting !== original.setting
                                                                    ) : false;

                                                                    return (
                                                                        <SceneEditCard
                                                                            key={scene.id}
                                                                            scene={scene}
                                                                            index={idx}
                                                                            isEditing={isEditing}
                                                                            isSaving={isSaving}
                                                                            hasUnsavedChanges={hasUnsavedChanges}
                                                                            onEdit={() => setEditingScene(scene.id)}
                                                                            onCancel={() => {
                                                                                setEditingScene(null);
                                                                                // Restore original values
                                                                                if (original) {
                                                                                    setScenes((prev) =>
                                                                                        prev.map((s) => (s.id === scene.id ? original : s))
                                                                                    );
                                                                                }
                                                                            }}
                                                                            onSave={() => handleSaveScene(scene.id)}
                                                                            onChange={(field, value) => handleSceneChange(scene.id, field, value)}
                                                                        />
                                                                    );
                                                                })}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                <Button onClick={handleContinue} className="w-full mt-6" size="lg">
                                                    <Users className="mr-2 h-4 w-4" />
                                                    继续设置角色
                                                </Button>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center justify-center py-20 text-center">
                                                <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center mb-6 ring-1 ring-primary/20">
                                                    <Sparkles className="h-10 w-10 text-primary" />
                                                </div>
                                                <h3 className="text-lg font-semibold mb-2">等待解析</h3>
                                                <p className="text-muted-foreground text-sm max-w-sm">
                                                    输入故事后点击"解析故事"
                                                    <br />
                                                    AI 将自动识别角色、场景和分镜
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
