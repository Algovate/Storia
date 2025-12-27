"use client";

import { useState, useEffect, useRef, use } from "react";
import { useRouter } from "next/navigation";
import {
    Button, Textarea, ToastContainer, useToast
} from "@/components/ui";
import { ProjectHeader } from "@/components/project";
import { CharacterGrid, SceneList } from "@/components/project";
import {
    Sparkles, Loader2, Users, MapPin, FileText,
    ChevronRight, X, ChevronLeft, Wand2, Eye, Pencil, Maximize2, Minimize2, AlignLeft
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


    // Characters state
    const [characters, setCharacters] = useState<Character[]>([]);
    const [generatingRef, setGeneratingRef] = useState<string | null>(null);
    const [isBatchGenerating, setIsBatchGenerating] = useState(false);

    // Scenes state
    const [scenes, setScenes] = useState<Scene[]>([]);
    const [originalScenes, setOriginalScenes] = useState<Scene[]>([]);
    const [editingScene, setEditingScene] = useState<string | null>(null);
    const [savingScene, setSavingScene] = useState<string | null>(null);
    const [generatingSceneRef, setGeneratingSceneRef] = useState<string | null>(null);

    // Image modal
    const [expandedImage, setExpandedImage] = useState<string | null>(null);

    // Toast
    const toast = useToast();
    const toastRef = useRef(toast);

    // Smart Assistant State
    const [isSmartAssistantOpen, setIsSmartAssistantOpen] = useState(false);
    const [smartPrompt, setSmartPrompt] = useState("");
    const [isGeneratingStory, setIsGeneratingStory] = useState(false);

    // Editor Mode State
    const [isPreviewMode, setIsPreviewMode] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);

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

    // Update character details
    async function handleCharacterUpdate(characterId: string, updates: Partial<Character>) {
        try {
            const res = await fetch(`/api/projects/${projectId}/characters/${characterId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updates),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "更新失败");
            }

            // Update local state
            setCharacters((prev) =>
                prev.map((c) => (c.id === characterId ? { ...c, ...updates } : c))
            );
            toast.success("角色信息已更新");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "更新角色信息失败");
        }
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

    // Scene reference image handlers
    async function handleGenerateSceneRef(sceneId: string) {
        setGeneratingSceneRef(sceneId);
        try {
            const res = await fetch(`/api/projects/${projectId}/scenes/${sceneId}/reference`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "生成失败");
            }

            // Refresh project data to get updated scene references
            const projectRes = await fetch(`/api/projects/${projectId}`);
            const projectData = await projectRes.json();
            if (projectData.story?.scenes) {
                setScenes(projectData.story.scenes);
                setOriginalScenes(JSON.parse(JSON.stringify(projectData.story.scenes)));
            }
            toast.success("场景母图生成成功");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "生成场景母图失败");
        } finally {
            setGeneratingSceneRef(null);
        }
    }

    async function handleConfirmSceneRef(sceneId: string) {
        try {
            const res = await fetch(`/api/projects/${projectId}/scenes/${sceneId}/reference`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ isConfirmed: true }),
            });

            if (!res.ok) {
                throw new Error("确认失败");
            }

            // Update local state
            setScenes((prev) =>
                prev.map((s) =>
                    s.id === sceneId && s.referenceImage
                        ? { ...s, referenceImage: { ...s.referenceImage, isConfirmed: true } }
                        : s
                )
            );
            toast.success("场景母图已确认");
        } catch {
            toast.error("确认场景母图失败");
        }
    }

    // Batch scene reference handlers
    const [isBatchSceneGenerating, setIsBatchSceneGenerating] = useState(false);

    async function handleBatchGenerateSceneRef() {
        const scenesToGenerate = scenes.filter(s => !s.referenceImage?.imageUrl);
        if (scenesToGenerate.length === 0) {
            toast.info("所有场景都已有母图");
            return;
        }

        setIsBatchSceneGenerating(true);
        let successCount = 0;

        for (const scene of scenesToGenerate) {
            try {
                setGeneratingSceneRef(scene.id);
                const res = await fetch(`/api/projects/${projectId}/scenes/${scene.id}/reference`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                });

                if (res.ok) {
                    successCount++;
                    // Update local state immediately
                    const data = await res.json();
                    setScenes(prev => prev.map(s =>
                        s.id === scene.id
                            ? { ...s, referenceImage: data.referenceImage }
                            : s
                    ));
                }
            } catch (e) {
                console.error(`Failed to generate scene ref for ${scene.id}:`, e);
            }
        }

        setGeneratingSceneRef(null);
        setIsBatchSceneGenerating(false);
        toast.success(`已生成 ${successCount}/${scenesToGenerate.length} 个场景母图`);
    }

    async function handleBatchConfirmSceneRef() {
        const scenesToConfirm = scenes.filter(s => s.referenceImage?.imageUrl && !s.referenceImage?.isConfirmed);
        if (scenesToConfirm.length === 0) {
            toast.info("所有场景母图都已确认");
            return;
        }

        let successCount = 0;
        for (const scene of scenesToConfirm) {
            try {
                const res = await fetch(`/api/projects/${projectId}/scenes/${scene.id}/reference`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ isConfirmed: true }),
                });

                if (res.ok) {
                    successCount++;
                }
            } catch (e) {
                console.error(`Failed to confirm scene ref for ${scene.id}:`, e);
            }
        }

        // Update local state
        setScenes(prev => prev.map(s =>
            s.referenceImage?.imageUrl
                ? { ...s, referenceImage: { ...s.referenceImage, isConfirmed: true } }
                : s
        ));
        toast.success(`已确认 ${successCount}/${scenesToConfirm.length} 个场景母图`);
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

            <main className="flex-1 flex overflow-hidden relative">
                {/* Left Sidebar: Characters */}
                <div className="w-[280px] border-r bg-muted/10 flex flex-col h-full shrink-0">
                    <div className="h-11 border-b bg-background/50 backdrop-blur px-3 flex items-center justify-between shrink-0">
                        <span className="font-semibold text-xs flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5" />
                            角色列表
                        </span>
                        {characters.length > 0 && (
                            <span className="text-[10px] text-muted-foreground">
                                {characters.filter(c => c.referenceImage?.isConfirmed).length}/{characters.length}
                            </span>
                        )}
                    </div>
                    <div className="flex-1 overflow-y-auto p-2 scrollbar-thin">
                        {!hasParsed ? (
                            <div className="h-full flex flex-col items-center justify-center text-center p-4 space-y-2 text-muted-foreground">
                                <Users className="h-8 w-8 opacity-20" />
                                <p className="text-xs">解析故事后自动生成角色</p>
                            </div>
                        ) : (
                            <CharacterGrid
                                characters={characters}
                                generatingId={generatingRef}
                                onGenerate={handleGenerateReference}
                                onConfirm={handleConfirmReference}
                                onBatchGenerate={handleBatchGenerate}
                                onBatchConfirm={handleBatchConfirm}
                                isBatchGenerating={isBatchGenerating}
                                onImageClick={setExpandedImage}
                                onCharacterUpdate={handleCharacterUpdate}
                                compact={true}
                            />
                        )}
                    </div>
                </div>

                {/* Center: Immersive Editor */}
                <div className={cn(
                    "flex-1 flex flex-col h-full bg-background transition-all duration-300 ease-in-out relative z-0 min-w-0",
                    isFullscreen && "fixed inset-0 z-50"
                )}>
                    {/* Editor Toolbar */}
                    <div className="h-11 border-b flex items-center justify-between px-4 bg-background/80 backdrop-blur z-20 sticky top-0">
                        <div className="flex items-center gap-3">
                            <span className="font-semibold text-sm flex items-center text-muted-foreground">
                                <FileText className="h-4 w-4 mr-2" />
                                故事剧本
                            </span>

                            {/* Word count with progress indicator */}
                            {wordCount > 0 && (
                                <div className="flex items-center gap-2">
                                    <div className="h-1.5 w-16 bg-muted rounded-full overflow-hidden">
                                        <div
                                            className={cn(
                                                "h-full rounded-full transition-all duration-300",
                                                wordCount < recommendedMin ? "bg-amber-400" :
                                                    wordCount <= recommendedMax ? "bg-green-500" : "bg-blue-500"
                                            )}
                                            style={{ width: `${Math.min(100, (wordCount / recommendedMax) * 100)}%` }}
                                        />
                                    </div>
                                    <span className={cn(
                                        "text-xs font-medium tabular-nums",
                                        isRecommendedLength ? "text-green-600" : "text-muted-foreground"
                                    )}>
                                        {wordCount} 字
                                    </span>
                                </div>
                            )}

                            {/* Paragraph count */}
                            {storyText.trim() && (
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                    <AlignLeft className="h-3 w-3" />
                                    {storyText.split(/\n\n+/).filter(p => p.trim()).length} 段
                                </span>
                            )}
                        </div>

                        <div className="flex items-center gap-1.5">
                            {/* Preview/Edit Toggle */}
                            <div className="flex items-center bg-muted/50 rounded-lg p-0.5">
                                <button
                                    onClick={() => setIsPreviewMode(false)}
                                    className={cn(
                                        "flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                                        !isPreviewMode
                                            ? "bg-background shadow-sm text-foreground"
                                            : "text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    <Pencil className="h-3 w-3" />
                                    编辑
                                </button>
                                <button
                                    onClick={() => setIsPreviewMode(true)}
                                    disabled={!storyText.trim()}
                                    className={cn(
                                        "flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                                        isPreviewMode
                                            ? "bg-background shadow-sm text-foreground"
                                            : "text-muted-foreground hover:text-foreground",
                                        !storyText.trim() && "opacity-50 cursor-not-allowed"
                                    )}
                                >
                                    <Eye className="h-3 w-3" />
                                    预览
                                </button>
                            </div>

                            {/* Fullscreen Toggle */}
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => setIsFullscreen(!isFullscreen)}
                                title={isFullscreen ? "退出全屏" : "全屏编辑"}
                            >
                                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                            </Button>

                            <div className="h-4 w-[1px] bg-border mx-1" />

                            <Button
                                variant="outline"
                                size="sm"
                                className="h-8 shadow-sm"
                                onClick={() => setIsSmartAssistantOpen(!isSmartAssistantOpen)}
                            >
                                <Sparkles className="mr-1.5 h-3.5 w-3.5 text-purple-500" />
                                {isSmartAssistantOpen ? "关闭助手" : "AI 助手"}
                            </Button>

                            <div className="h-4 w-[1px] bg-border mx-1" />

                            <Button
                                onClick={handleParse}
                                disabled={isParsing || storyText.length < 10}
                                size="sm"
                                variant="secondary"
                                className="h-8 text-xs"
                            >
                                <span className="inline-flex items-center">
                                    {isParsing ? (
                                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <Wand2 className="mr-1.5 h-3.5 w-3.5" />
                                    )}
                                </span>
                                {isParsing ? "解析中" : (hasParsed ? "重新解析" : "自动拆解场景")}
                            </Button>
                        </div>
                    </div>

                    {/* Editor Canvas */}
                    <div className="flex-1 overflow-y-auto relative no-scrollbar">
                        <div className={cn(
                            "max-w-[80ch] mx-auto py-6 px-6 min-h-full",
                            isPreviewMode && "animate-in fade-in duration-200"
                        )}>
                            {!isPreviewMode ? (
                                /* Edit Mode */
                                <Textarea
                                    value={storyText}
                                    onChange={(e) => setStoryText(e.target.value)}
                                    placeholder="在这里开始创作你的故事...

提示：
1. 简单描述你的想法，或者直接粘贴剧本
2. 点击右上角的「AI 助手」获取灵感
3. 完成后点击「自动拆解场景」"
                                    className="w-full h-full min-h-[calc(100vh-12rem)] resize-none border-0 focus-visible:ring-0 p-0 text-base leading-relaxed text-foreground/90 bg-transparent placeholder:text-muted-foreground/40 font-serif"
                                    disabled={isParsing}
                                    spellCheck={false}
                                />
                            ) : (
                                /* Preview Mode - Styled Markdown Viewer */
                                <div className="prose prose-lg prose-slate dark:prose-invert max-w-none animate-in fade-in duration-200">
                                    {storyText.split(/\n/).map((line, idx) => {
                                        const trimmedLine = line.trim();

                                        // Empty line = paragraph break
                                        if (!trimmedLine) {
                                            return <div key={idx} className="h-4" />;
                                        }

                                        // H1: # Title
                                        if (trimmedLine.startsWith('# ')) {
                                            return (
                                                <h1 key={idx} className="text-3xl font-bold text-foreground mt-8 mb-4 pb-2 border-b border-border/50">
                                                    {trimmedLine.slice(2)}
                                                </h1>
                                            );
                                        }

                                        // H2: ## or 《...》 Style title
                                        if (trimmedLine.startsWith('## ') || trimmedLine.startsWith('《')) {
                                            const title = trimmedLine.startsWith('## ') ? trimmedLine.slice(3) : trimmedLine;
                                            return (
                                                <h2 key={idx} className="text-2xl font-bold text-foreground mt-8 mb-3 flex items-center gap-2">
                                                    <span className="w-1 h-6 bg-primary rounded-full" />
                                                    {title}
                                                </h2>
                                            );
                                        }

                                        // H3: ### Section
                                        if (trimmedLine.startsWith('### ')) {
                                            return (
                                                <h3 key={idx} className="text-xl font-semibold text-foreground/90 mt-6 mb-2 flex items-center gap-2">
                                                    <span className="w-2 h-2 bg-primary/60 rounded-full" />
                                                    {trimmedLine.slice(4)}
                                                </h3>
                                            );
                                        }

                                        // Divider: ---
                                        if (trimmedLine === '---' || trimmedLine === '***') {
                                            return (
                                                <div key={idx} className="my-8 flex items-center justify-center gap-2">
                                                    <span className="w-2 h-2 rounded-full bg-muted-foreground/30" />
                                                    <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/20" />
                                                    <span className="w-2 h-2 rounded-full bg-muted-foreground/30" />
                                                </div>
                                            );
                                        }

                                        // Dialogue: Lines starting with "xxx:" or in quotes
                                        if (/^["「『]/.test(trimmedLine) || /^.{1,10}[：:]\s*["「『]/.test(trimmedLine)) {
                                            return (
                                                <p key={idx} className="text-lg leading-relaxed my-2 pl-4 border-l-2 border-primary/30 text-foreground/80 italic">
                                                    {trimmedLine}
                                                </p>
                                            );
                                        }

                                        // Regular paragraph
                                        return (
                                            <p key={idx} className="text-lg leading-loose my-2 text-foreground/90 font-serif first-letter:text-xl first-letter:font-semibold">
                                                {trimmedLine}
                                            </p>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Smart Assistant - Floating Panel */}
                    {isSmartAssistantOpen && (
                        <div className="absolute right-6 top-20 z-30 w-80 bg-card/95 backdrop-blur-md border rounded-xl shadow-2xl p-4 flex flex-col gap-4 animate-in slide-in-from-right-5 fade-in duration-300 ring-1 ring-black/5">
                            <div className="flex items-center justify-between pb-2 border-b border-border/50">
                                <h3 className="font-semibold text-sm flex items-center gap-2 text-foreground">
                                    <Sparkles className="h-4 w-4 text-purple-500" />
                                    创作助手
                                </h3>
                                <Button variant="ghost" size="icon" className="h-6 w-6 rounded-full hover:bg-muted" onClick={() => setIsSmartAssistantOpen(false)}>
                                    <X className="h-3 w-3" />
                                </Button>
                            </div>

                            <Tabs defaultValue="create" className="w-full">
                                <TabsList className="grid w-full grid-cols-2 h-8 bg-muted/50 p-0.5">
                                    <TabsTrigger value="create" className="text-xs rounded-sm data-[state=active]:bg-background data-[state=active]:shadow-sm">灵感生成</TabsTrigger>
                                    <TabsTrigger value="improve" className="text-xs rounded-sm data-[state=active]:bg-background data-[state=active]:shadow-sm">润色优化</TabsTrigger>
                                </TabsList>

                                <TabsContent value="create" className="space-y-3 mt-3">
                                    <div className="space-y-2">
                                        <Label className="text-xs text-muted-foreground">简述你的想法</Label>
                                        <Textarea
                                            placeholder="例：赛博朋克风格的侦探故事，雨夜，霓虹灯..."
                                            className="h-24 text-sm resize-none bg-background/50 focus:bg-background transition-colors"
                                            value={smartPrompt}
                                            onChange={(e) => setSmartPrompt(e.target.value)}
                                        />
                                    </div>
                                    <Button
                                        className="w-full bg-purple-600 hover:bg-purple-700 text-white shadow-md shadow-purple-500/20"
                                        size="sm"
                                        disabled={isGeneratingStory || !smartPrompt.trim()}
                                        onClick={() => handleSmartGenerate("create")}
                                    >
                                        {isGeneratingStory ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : <Wand2 className="mr-2 h-3 w-3" />}
                                        {isGeneratingStory ? "生成中..." : "生成故事大纲"}
                                    </Button>
                                </TabsContent>

                                <TabsContent value="improve" className="space-y-3 mt-3">
                                    <div className="space-y-2">
                                        <Label className="text-xs text-muted-foreground">优化选项</Label>
                                        <div className="grid grid-cols-2 gap-2">
                                            <Button variant="outline" size="sm" className="justify-start h-7 text-xs px-2 bg-background/50" onClick={() => setSmartPrompt("润色文笔，使其更优美")}>✨ 润色文笔</Button>
                                            <Button variant="outline" size="sm" className="justify-start h-7 text-xs px-2 bg-background/50" onClick={() => setSmartPrompt("扩写细节，增加画面感")}>🔥 扩写细节</Button>
                                            <Button variant="outline" size="sm" className="justify-start h-7 text-xs px-2 bg-background/50" onClick={() => setSmartPrompt("强化冲突和戏剧性")}>🎭 增加张力</Button>
                                            <Button variant="outline" size="sm" className="justify-start h-7 text-xs px-2 bg-background/50" onClick={() => setSmartPrompt("优化对白，使其更自然")}>💬 优化对白</Button>
                                        </div>
                                        <Textarea
                                            placeholder="自定义指令..."
                                            className="h-16 text-sm resize-none mt-2 bg-background/50 focus:bg-background transition-colors"
                                            value={smartPrompt}
                                            onChange={(e) => setSmartPrompt(e.target.value)}
                                        />
                                    </div>
                                    <Button
                                        className="w-full bg-purple-600 hover:bg-purple-700 text-white shadow-md shadow-purple-500/20"
                                        size="sm"
                                        disabled={isGeneratingStory || !storyText.trim() || !smartPrompt.trim()}
                                        onClick={() => handleSmartGenerate("improve")}
                                    >
                                        {isGeneratingStory ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : <Sparkles className="mr-2 h-3 w-3" />}
                                        {isGeneratingStory ? "优化中..." : "执行优化"}
                                    </Button>
                                </TabsContent>
                            </Tabs>
                        </div>
                    )}
                </div>

                {/* Right Sidebar: Scenes */}
                <div className="w-[320px] border-l bg-muted/10 flex flex-col h-full shrink-0">
                    {/* Scenes Header */}
                    <div className="h-11 border-b bg-background/50 backdrop-blur px-3 flex items-center justify-between shrink-0">
                        <span className="font-semibold text-xs flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5" />
                            场景大纲
                        </span>
                        {scenes.length > 0 && (
                            <span className="text-[10px] text-muted-foreground">
                                {scenes.length} 个场景
                            </span>
                        )}
                    </div>

                    {/* Scenes Content */}
                    <div className="flex-1 overflow-y-auto p-2 scrollbar-thin">
                        {!hasParsed ? (
                            <div className="h-full flex flex-col items-center justify-center text-center p-4 space-y-2 text-muted-foreground">
                                <MapPin className="h-8 w-8 opacity-20" />
                                <p className="text-xs">解析故事后自动生成场景</p>
                            </div>
                        ) : (
                            <SceneList
                                scenes={scenes}
                                editingId={editingScene}
                                savingId={savingScene}
                                generatingRefId={generatingSceneRef}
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
                                onGenerateRef={handleGenerateSceneRef}
                                onConfirmRef={handleConfirmSceneRef}
                                onBatchGenerateRef={handleBatchGenerateSceneRef}
                                onBatchConfirmRef={handleBatchConfirmSceneRef}
                                isBatchGenerating={isBatchSceneGenerating}
                            />
                        )}
                    </div>

                    {/* Sidebar Footer Actions */}
                    <div className="p-3 border-t bg-gradient-to-t from-background to-transparent shrink-0">
                        {allConfirmed ? (
                            <Button
                                onClick={handleContinue}
                                size="sm"
                                className="w-full bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 hover:-translate-y-0.5 transition-all duration-200 font-medium"
                            >
                                进入创作工坊
                                <ChevronRight className="h-4 w-4 ml-1.5" />
                            </Button>
                        ) : (
                            <div className="flex flex-col items-center gap-2">
                                <Button
                                    variant="outline"
                                    className="w-full opacity-50 cursor-not-allowed"
                                    disabled
                                >
                                    进入创作工坊
                                    <ChevronRight className="h-4 w-4 ml-1.5" />
                                </Button>
                                <p className="text-[10px] text-muted-foreground">
                                    请先确认所有角色设定
                                </p>
                            </div>
                        )}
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
