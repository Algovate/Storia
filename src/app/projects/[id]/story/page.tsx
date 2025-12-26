"use client";

import { useState, useEffect, useRef, use } from "react";
import { useRouter } from "next/navigation";
import {
    Button, Textarea, ToastContainer, useToast, Badge
} from "@/components/ui";
import { ProjectHeader } from "@/components/project";
import { CharacterGrid, SceneList } from "@/components/project";
import {
    Sparkles, Loader2, Users, MapPin, FileText,
    ChevronRight, X, ChevronLeft, Wand2
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger, Label } from "@/components/ui";
import type { Scene } from "@/types/project";
import { cn } from "@/lib/utils";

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

    // Smart Assistant State
    const [isSmartAssistantOpen, setIsSmartAssistantOpen] = useState(false);
    const [smartPrompt, setSmartPrompt] = useState("");
    const [isGeneratingStory, setIsGeneratingStory] = useState(false);

    async function handleSmartGenerate(type: "create" | "improve") {
        if (!smartPrompt.trim()) return;

        setIsGeneratingStory(true);
        try {
            const res = await fetch(`/api/projects/${projectId}/story/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    type,
                    prompt: smartPrompt,
                    currentText: type === "improve" ? storyText : undefined
                }),
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "生成失败");
            }

            if (data.result) {
                setStoryText(data.result);
                toast.success(type === "create" ? "故事生成成功！" : "故事优化成功！");
                setIsSmartAssistantOpen(false);
                setSmartPrompt("");
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "请求失败，请稍后重试");
        } finally {
            setIsGeneratingStory(false);
        }
    }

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



    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="h-screen w-full bg-background flex flex-col overflow-hidden">
            <ToastContainer toasts={toast.toasts} onClose={toast.removeToast} />
            <ProjectHeader projectId={projectId} projectName={project?.name} />

            <main className="flex-1 flex overflow-hidden">
                <div className="flex-1 flex w-full h-full">
                    {/* Left Pane: Story Input */}
                    <div className="w-[45%] border-r bg-background flex flex-col relative">
                        {/* New Smart Assistant Panel */}
                        <div className="absolute right-4 top-16 z-10 flex flex-col gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-8 shadow-sm bg-background/80 backdrop-blur"
                                onClick={() => setIsSmartAssistantOpen(!isSmartAssistantOpen)}
                            >
                                <Sparkles className="mr-1.5 h-3.5 w-3.5 text-purple-500" />
                                智能助手
                            </Button>
                        </div>

                        {isSmartAssistantOpen && (
                            <div className="absolute right-4 top-24 z-20 w-80 bg-card border rounded-lg shadow-xl p-4 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-200">
                                <div className="flex items-center justify-between border-b pb-2">
                                    <h3 className="font-semibold text-sm flex items-center gap-2">
                                        <Sparkles className="h-4 w-4 text-purple-500" />
                                        AI 创作助手
                                    </h3>
                                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setIsSmartAssistantOpen(false)}>
                                        <X className="h-3 w-3" />
                                    </Button>
                                </div>

                                <Tabs defaultValue="create" className="w-full">
                                    <TabsList className="grid w-full grid-cols-2 h-8">
                                        <TabsTrigger value="create" className="text-xs">灵感生成</TabsTrigger>
                                        <TabsTrigger value="improve" className="text-xs">润色优化</TabsTrigger>
                                    </TabsList>

                                    <TabsContent value="create" className="space-y-3 mt-3">
                                        <div className="space-y-2">
                                            <Label className="text-xs text-muted-foreground">输入你的灵感或简要想法</Label>
                                            <Textarea
                                                placeholder="例如：一个发生在2077年的赛博朋克侦探故事，主角是一个寻找失踪机器猫的仿生人..."
                                                className="h-24 text-sm resize-none"
                                                value={smartPrompt}
                                                onChange={(e) => setSmartPrompt(e.target.value)}
                                            />
                                        </div>
                                        <Button
                                            className="w-full"
                                            size="sm"
                                            disabled={isGeneratingStory || !smartPrompt.trim()}
                                            onClick={() => handleSmartGenerate("create")}
                                        >
                                            {isGeneratingStory ? (
                                                <>
                                                    <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                                                    生成中...
                                                </>
                                            ) : (
                                                <>
                                                    <Wand2 className="mr-2 h-3 w-3" />
                                                    生成故事
                                                </>
                                            )}
                                        </Button>
                                    </TabsContent>

                                    <TabsContent value="improve" className="space-y-3 mt-3">
                                        <div className="space-y-2">
                                            <Label className="text-xs text-muted-foreground">选择优化方向</Label>
                                            <div className="grid grid-cols-2 gap-2">
                                                <Button variant="outline" size="sm" className="justify-start h-8 text-xs font-normal" onClick={() => setSmartPrompt("润色这段文字，使其文笔更优美流畅")}>✨ 润色文笔</Button>
                                                <Button variant="outline" size="sm" className="justify-start h-8 text-xs font-normal" onClick={() => setSmartPrompt("扩写这段情节，增加更多细节描写")}>🔥 扩写细节</Button>
                                                <Button variant="outline" size="sm" className="justify-start h-8 text-xs font-normal" onClick={() => setSmartPrompt("增加对话的张力和冲突感")}>🎭 增加戏剧性</Button>
                                                <Button variant="outline" size="sm" className="justify-start h-8 text-xs font-normal" onClick={() => setSmartPrompt("改为更加口语化、自然的对白")}>💬 优化对白</Button>
                                            </div>
                                            <Textarea
                                                placeholder="或输入自定义指令..."
                                                className="h-20 text-sm resize-none mt-2"
                                                value={smartPrompt}
                                                onChange={(e) => setSmartPrompt(e.target.value)}
                                            />
                                        </div>
                                        <Button
                                            className="w-full"
                                            size="sm"
                                            disabled={isGeneratingStory || !storyText.trim() || !smartPrompt.trim()}
                                            onClick={() => handleSmartGenerate("improve")}
                                        >
                                            {isGeneratingStory ? (
                                                <>
                                                    <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                                                    优化中...
                                                </>
                                            ) : (
                                                <>
                                                    <Sparkles className="mr-2 h-3 w-3" />
                                                    开始优化
                                                </>
                                            )}
                                        </Button>
                                    </TabsContent>
                                </Tabs>
                            </div>
                        )}

                        <div className="p-4 border-b bg-muted/20 flex items-center justify-between shrink-0 h-14">
                            <div className="flex items-center gap-2">
                                <FileText className="h-4 w-4 text-primary" />
                                <span className="font-semibold text-sm">故事剧本</span>
                                {wordCount > 0 && (
                                    <Badge variant="outline" className={cn(
                                        "ml-2 text-xs",
                                        isRecommendedLength ? "text-green-600 border-green-200" : "text-muted-foreground"
                                    )}>
                                        {wordCount} 字
                                    </Badge>
                                )}
                            </div>
                            <Button
                                onClick={handleParse}
                                disabled={isParsing || storyText.length < 10}
                                size="sm"
                                className="h-8 text-xs"
                            >
                                {isParsing ? (
                                    <>
                                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                        解析中
                                    </>
                                ) : (
                                    <>
                                        <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                                        {hasParsed ? "重新解析" : "开始解析"}
                                    </>
                                )}
                            </Button>
                        </div>
                        <div className="flex-1 relative">
                            <Textarea
                                value={storyText}
                                onChange={(e) => setStoryText(e.target.value)}
                                placeholder="在此输入故事内容..."
                                className="absolute inset-0 w-full h-full resize-none border-0 focus-visible:ring-0 rounded-none p-6 text-base leading-relaxed"
                                disabled={isParsing || isGeneratingStory}
                            />
                        </div>
                    </div>

                    {/* Right Pane: Analysis Results */}
                    <div className="flex-1 flex flex-col bg-muted/10">
                        {/* Tabs Header */}
                        <div className="border-b bg-background px-4 shrink-0 h-14 flex items-center justify-between">
                            <div className="flex h-full">
                                {[
                                    { id: "characters" as const, label: "角色设定", icon: Users, count: characters.length },
                                    { id: "scenes" as const, label: "场景分镜", icon: MapPin, count: scenes.length },
                                ].map((tab) => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={cn(
                                            "flex items-center gap-2 px-4 h-full text-sm font-medium transition-colors border-b-2",
                                            activeTab === tab.id
                                                ? "border-primary text-primary bg-primary/5"
                                                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
                                        )}
                                    >
                                        <tab.icon className="h-4 w-4" />
                                        {tab.label}
                                        {tab.count > 0 && (
                                            <Badge variant="secondary" className="text-xs px-1.5 py-0 h-5">
                                                {tab.count}
                                            </Badge>
                                        )}
                                    </button>
                                ))}
                            </div>

                            {/* Actions area */}
                            <div className="flex items-center gap-2">
                                {allConfirmed && (
                                    <Button onClick={handleContinue} size="sm" className="h-8 gap-1.5">
                                        进入创作工坊
                                        <ChevronRight className="h-3.5 w-3.5" />
                                    </Button>
                                )}
                            </div>
                        </div>

                        {/* Tab Content Area */}
                        <div className="flex-1 overflow-y-auto p-6 scrollbar-thin">
                            {isParsing ? (
                                <div className="h-full flex flex-col items-center justify-center p-8 space-y-4">
                                    <Loader2 className="h-10 w-10 animate-spin text-primary" />
                                    <p className="text-muted-foreground animate-pulse">正在智能解析故事结构...</p>
                                </div>
                            ) : !hasParsed ? (
                                <div className="h-full flex flex-col items-center justify-center text-center p-8">
                                    <div className="h-20 w-20 rounded-2xl bg-muted/50 flex items-center justify-center mb-6">
                                        <Sparkles className="h-10 w-10 text-muted-foreground/30" />
                                    </div>
                                    <h3 className="text-lg font-semibold mb-2">等待解析</h3>
                                    <p className="text-muted-foreground max-w-sm">
                                        AI 将自动提取角色并拆分场景。
                                    </p>
                                </div>
                            ) : (
                                <div className="max-w-3xl mx-auto w-full">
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
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </main>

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
