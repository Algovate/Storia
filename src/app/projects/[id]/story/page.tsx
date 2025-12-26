"use client";

import { useState, useEffect, useRef, use } from "react";
import { useRouter } from "next/navigation";
import {
    Button, Textarea, Card, CardHeader, CardTitle, CardDescription, CardContent,
    Badge, ToastContainer, useToast, Skeleton
} from "@/components/ui";
import { Header, Sidebar, PageContainer } from "@/components/layout";
import { CharacterGrid, SceneList } from "@/components/project";
import {
    Sparkles, Loader2, BookOpen, Users, MapPin, FileText,
    ChevronRight, LayoutGrid, X, ChevronLeft
} from "lucide-react";
import type { Scene } from "@/types/project";
import { cn } from "@/lib/utils";
import { getEntityNavigationSteps } from "@/lib/navigation";

interface StoryPageProps {
    params: Promise<{ id: string }>;
}

interface Character {
    id: string;
    name: string;
    description?: string;
    appearance?: string;
    clothing?: string;
    colors?: string;
    isMain?: boolean;
    referenceImage?: {
        imageUrl?: string;
        thumbnailUrl?: string;
        isConfirmed?: boolean;
    } | null;
}

interface ParseResult {
    message?: string;
    characters?: Character[];
    story?: {
        scenes?: Scene[];
    };
}

type TabType = "characters" | "scenes";

export default function StoryPage({ params }: StoryPageProps) {
    const router = useRouter();
    const { id: projectId } = use(params);

    // Core state
    const [storyText, setStoryText] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [isParsing, setIsParsing] = useState(false);
    const [parseResult, setParseResult] = useState<ParseResult | null>(null);
    const [project, setProject] = useState<{
        name?: string;
        status?: string;
        story?: { rawText?: string; scenes?: Scene[] };
        characters?: Character[];
        panels?: Array<{ id: string; imageUrl?: string | null }>;
    } | null>(null);

    // Tabs
    const [activeTab, setActiveTab] = useState<TabType>("characters");

    // Characters state
    const [characters, setCharacters] = useState<Character[]>([]);
    const [generatingRef, setGeneratingRef] = useState<string | null>(null);
    const [isBatchGenerating, setIsBatchGenerating] = useState(false);

    // Scenes state
    const [scenes, setScenes] = useState<Scene[]>([]);
    const [originalScenes, setOriginalScenes] = useState<Scene[]>([]);
    const [editingScene, setEditingScene] = useState<string | null>(null);
    const [savingScene, setSavingScene] = useState<string | null>(null);

    // Image modal
    const [expandedImage, setExpandedImage] = useState<string | null>(null);

    // Toast
    const toast = useToast();
    const toastRef = useRef(toast);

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
                if (data.characters) {
                    setCharacters(data.characters);
                }
                if (data.story?.scenes) {
                    setScenes(data.story.scenes);
                    setOriginalScenes(JSON.parse(JSON.stringify(data.story.scenes)));
                    // Auto-show parse result if we have data
                    setParseResult({
                        characters: data.characters,
                        story: { scenes: data.story.scenes }
                    });
                }
            } catch {
                toastRef.current.error("加载项目失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId]);

    // Parse story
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
            if (data.characters) {
                setCharacters(data.characters);
            }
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

    // Character handlers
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
            setCharacters(data.characters || []);

            if (result.panelsCleared > 0) {
                toast.warning(result.warning || `已清除 ${result.panelsCleared} 个已生成的分镜图像`);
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

            const res = await fetch(`/api/projects/${projectId}`);
            const data = await res.json();
            setProject(data);
            setCharacters(data.characters || []);
            toast.success("角色已确认");
        } catch {
            toast.error("确认失败");
        }
    }

    async function handleBatchGenerate() {
        const needsGeneration = characters.filter((c) => !c.referenceImage?.imageUrl);

        if (needsGeneration.length === 0) {
            toast.info("所有角色都已生成母图");
            return;
        }

        setIsBatchGenerating(true);
        let successCount = 0;

        for (const character of needsGeneration) {
            try {
                const res = await fetch(`/api/projects/${projectId}/characters/${character.id}/reference`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ regenerate: false }),
                });

                if (res.ok) {
                    successCount++;
                }
            } catch {
                // Continue with next
            }

            // Refresh after each
            const projectRes = await fetch(`/api/projects/${projectId}`);
            const projectData = await projectRes.json();
            setProject(projectData);
            setCharacters(projectData.characters || []);
        }

        setIsBatchGenerating(false);
        toast.success(`批量生成完成！成功 ${successCount} 个`);
    }

    async function handleBatchConfirm() {
        const needsConfirm = characters.filter((c) => c.referenceImage?.imageUrl && !c.referenceImage?.isConfirmed);

        if (needsConfirm.length === 0) {
            toast.info("所有角色都已确认");
            return;
        }

        let successCount = 0;

        for (const character of needsConfirm) {
            try {
                const res = await fetch(`/api/projects/${projectId}/characters/${character.id}/reference`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ isConfirmed: true }),
                });

                if (res.ok) {
                    successCount++;
                }
            } catch {
                // Continue
            }
        }

        const projectRes = await fetch(`/api/projects/${projectId}`);
        const projectData = await projectRes.json();
        setProject(projectData);
        setCharacters(projectData.characters || []);
        toast.success(`批量确认完成！成功 ${successCount} 个`);
    }

    // Scene handlers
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
            toast.success("场景已保存");
        } catch {
            toast.error("保存场景失败");
        } finally {
            setSavingScene(null);
        }
    }

    function hasSceneChanges(sceneId: string): boolean {
        const scene = scenes.find((s) => s.id === sceneId);
        const original = originalScenes.find((s) => s.id === sceneId);
        if (!scene || !original) return false;
        return (
            scene.description !== original.description ||
            scene.mood !== original.mood ||
            scene.setting !== original.setting
        );
    }

    function handleContinue() {
        router.push(`/projects/${projectId}/panels`);
    }

    // Derived state
    const wordCount = storyText.length;
    const recommendedMin = 500;
    const recommendedMax = 2000;
    const isRecommendedLength = wordCount >= recommendedMin && wordCount <= recommendedMax;
    const allConfirmed = characters.length > 0 && characters.every((c) => c.referenceImage?.isConfirmed);
    const hasParsed = parseResult !== null || (characters.length > 0 || scenes.length > 0);

    const sidebarSteps = getEntityNavigationSteps(projectId, project || {});

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <ToastContainer toasts={toast.toasts} onClose={toast.removeToast} />
            <Header showNewProject={true} projectName={project?.name} projectStatus={project?.status} />

            <div className="flex flex-1 overflow-hidden">
                <Sidebar projectId={projectId} steps={sidebarSteps} />

                <main className="flex-1 overflow-y-auto">
                    <div className="py-4">
                        <PageContainer maxWidth="6xl">
                            {/* Page header */}
                            <div className="mb-4">
                                <div className="flex items-center gap-3">
                                    <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                                        <BookOpen className="h-5 w-5 text-primary" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <h1 className="text-xl font-semibold tracking-tight truncate">故事工坊</h1>
                                        <p className="text-xs text-muted-foreground truncate">
                                            输入故事 → 解析内容 → 确认角色与场景
                                        </p>
                                    </div>

                                    {/* Continue button */}
                                    {allConfirmed && (
                                        <Button onClick={handleContinue} className="gap-1.5">
                                            <LayoutGrid className="h-4 w-4" />
                                            进入创作工坊
                                            <ChevronRight className="h-4 w-4" />
                                        </Button>
                                    )}
                                </div>
                            </div>

                            <div className="grid gap-4 lg:grid-cols-2">
                                {/* Left: Story input */}
                                <Card className="lg:sticky lg:top-4 lg:self-start">
                                    <CardHeader className="pb-3">
                                        <CardTitle className="text-base">故事内容</CardTitle>
                                        <CardDescription className="text-xs">
                                            支持中文故事，建议 500-2000 字获得最佳效果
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
                                                className={cn(
                                                    "min-h-[400px] text-sm leading-relaxed resize-none",
                                                    "focus:ring-2 focus:ring-primary/20"
                                                )}
                                                disabled={isParsing}
                                            />
                                            <div className={cn(
                                                "absolute bottom-3 right-3 flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium",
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

                                        {/* Progress bar */}
                                        {wordCount > 0 && (
                                            <div className="space-y-1.5">
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className="text-muted-foreground">建议长度</span>
                                                    <span className={cn(
                                                        "font-medium",
                                                        isRecommendedLength ? "text-green-600 dark:text-green-400" : "text-muted-foreground"
                                                    )}>
                                                        {recommendedMin} - {recommendedMax} 字
                                                    </span>
                                                </div>
                                                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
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
                                                    {hasParsed ? "重新解析" : "解析故事"}
                                                </>
                                            )}
                                        </Button>
                                    </CardContent>
                                </Card>

                                {/* Right: Tabs for Characters and Scenes */}
                                <Card>
                                    <CardHeader className="pb-2">
                                        {/* Tab buttons */}
                                        <div className="flex border-b -mx-6 px-6">
                                            {[
                                                { id: "characters" as const, label: "角色", icon: Users, count: characters.length },
                                                { id: "scenes" as const, label: "场景", icon: MapPin, count: scenes.length },
                                            ].map((tab) => (
                                                <button
                                                    key={tab.id}
                                                    onClick={() => setActiveTab(tab.id)}
                                                    className={cn(
                                                        "flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium transition-colors relative",
                                                        activeTab === tab.id
                                                            ? "text-primary"
                                                            : "text-muted-foreground hover:text-foreground"
                                                    )}
                                                >
                                                    <tab.icon className="h-4 w-4" />
                                                    {tab.label}
                                                    {tab.count > 0 && (
                                                        <Badge variant="secondary" className="ml-1 text-xs px-1.5 py-0">
                                                            {tab.count}
                                                        </Badge>
                                                    )}
                                                    {activeTab === tab.id && (
                                                        <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
                                                    )}
                                                </button>
                                            ))}
                                        </div>
                                    </CardHeader>

                                    <CardContent className="pt-4">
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
                                        ) : !hasParsed ? (
                                            <div className="flex flex-col items-center justify-center py-16 text-center">
                                                <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center mb-4 ring-1 ring-primary/20">
                                                    <Sparkles className="h-8 w-8 text-primary" />
                                                </div>
                                                <h3 className="text-base font-semibold mb-1">等待解析</h3>
                                                <p className="text-sm text-muted-foreground max-w-xs">
                                                    输入故事后点击&quot;解析故事&quot;
                                                    <br />
                                                    AI 将自动识别角色和场景
                                                </p>
                                            </div>
                                        ) : (
                                            <>
                                                {activeTab === "characters" && (
                                                    <CharacterGrid
                                                        characters={characters}
                                                        generatingId={generatingRef}
                                                        onGenerate={handleGenerateReference}
                                                        onConfirm={handleConfirmReference}
                                                        onBatchGenerate={handleBatchGenerate}
                                                        onBatchConfirm={handleBatchConfirm}
                                                        isBatchGenerating={isBatchGenerating}
                                                        onImageClick={setExpandedImage}
                                                        compact={true}
                                                    />
                                                )}

                                                {activeTab === "scenes" && (
                                                    <SceneList
                                                        scenes={scenes}
                                                        editingId={editingScene}
                                                        savingId={savingScene}
                                                        onEdit={setEditingScene}
                                                        onCancel={() => {
                                                            setEditingScene(null);
                                                            // Restore original
                                                            const original = originalScenes.find((s) => s.id === editingScene);
                                                            if (original && editingScene) {
                                                                setScenes((prev) =>
                                                                    prev.map((s) => (s.id === editingScene ? original : s))
                                                                );
                                                            }
                                                        }}
                                                        onSave={handleSaveScene}
                                                        onChange={handleSceneChange}
                                                        hasChanges={hasSceneChanges}
                                                    />
                                                )}
                                            </>
                                        )}
                                    </CardContent>
                                </Card>
                            </div>
                        </PageContainer>
                    </div>
                </main>
            </div>

            {/* Image Modal */}
            {expandedImage && (() => {
                const currentIndex = characters.findIndex((c) => c.id === expandedImage);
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
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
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
        </div>
    );
}
