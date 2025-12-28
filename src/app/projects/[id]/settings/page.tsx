"use client";

import { useState, useEffect, use } from "react";
import { Button, useToast, Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui";
import { ProjectHeader } from "@/components/project";
import { Loader2, Save } from "lucide-react";
import { ASPECT_RATIOS } from "@/lib/constants";
import type { Project } from "@/types/project";

interface SettingsPageProps {
    params: Promise<{ id: string }>;
}

const VIDEO_MODELS = [
    { value: "local-ffmpeg", label: "动效视频 (本地)", description: "快速生成，基于镜头设置" },
    { value: "volcengine-v2", label: "AI视频 (Volcengine)", description: "高质量生成，消耗点数" },
];

export default function SettingsPage({ params }: SettingsPageProps) {
    const { id: projectId } = use(params);
    const toast = useToast();

    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [project, setProject] = useState<Project | null>(null);

    // Form state
    const [aspectRatio, setAspectRatio] = useState<string>("16:9");
    const [videoModel, setVideoModel] = useState<string>("local-ffmpeg");
    const [imageStyle, setImageStyle] = useState<string>("");
    const [globalNegativePrompt, setGlobalNegativePrompt] = useState<string>("");

    // Fetch project
    useEffect(() => {
        async function fetchProject() {
            try {
                const res = await fetch(`/api/projects/${projectId}`);
                if (!res.ok) throw new Error("Failed to fetch project");
                const data = await res.json();
                setProject(data);
                setAspectRatio(data.aspectRatio || "16:9");
                setVideoModel(data.videoModel || "local-ffmpeg");
                setImageStyle(data.imageStyle || "");
                setGlobalNegativePrompt(data.globalNegativePrompt || "");
            } catch {
                toast.error("加载项目设置失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId, toast]);

    async function handleSave() {
        setIsSaving(true);
        try {
            const res = await fetch(`/api/projects/${projectId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    aspectRatio,
                    videoModel,
                    imageStyle,
                    globalNegativePrompt
                }),
            });
            if (!res.ok) throw new Error("Failed to save settings");
            const updated = await res.json();
            setProject(updated);
            toast.success("设置已保存");
        } catch {
            toast.error("保存设置失败");
        } finally {
            setIsSaving(false);
        }
    }

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="h-screen w-full bg-background flex flex-col overflow-hidden">
            <ProjectHeader projectId={projectId} projectName={project?.name} />

            <main className="flex-1 overflow-auto p-6">
                <div className="max-w-2xl mx-auto space-y-6">
                    <div>
                        <h1 className="text-2xl font-bold">项目设置</h1>
                        <p className="text-muted-foreground mt-1">配置项目的全局参数</p>
                    </div>

                    {/* Image Settings */}
                    <Card>
                        <CardHeader>
                            <CardTitle>画面设置</CardTitle>
                            <CardDescription>配置漫画生成的美术风格</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {/* Image Style */}
                            <div className="space-y-2">
                                <label className="text-sm font-medium">美术风格 (Prompt Styling)</label>
                                <div className="space-y-2">
                                    <input
                                        type="text"
                                        placeholder="例如：Japanese Noir, Watercolor, Cyberpunk, 80s Anime..."
                                        value={imageStyle}
                                        onChange={(e) => setImageStyle(e.target.value)}
                                        className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-primary"
                                    />
                                    <div className="flex gap-2 text-xs">
                                        <Button variant="outline" size="sm" onClick={() => setImageStyle("Japanese Manga, Clean Lines")}>日式黑白</Button>
                                        <Button variant="outline" size="sm" onClick={() => setImageStyle("Cinematic, Dramatic Lighting")}>电影质感</Button>
                                        <Button variant="outline" size="sm" onClick={() => setImageStyle("Watercolor, Soft Colors")}>水彩风格</Button>
                                        <Button variant="outline" size="sm" onClick={() => setImageStyle("American Comic, Bold Colors")}>美漫风格</Button>
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        此描述将作为 Style Prompt 附加到所有分镜生成指引中
                                    </p>
                                </div>
                            </div>

                            {/* Negative Prompt */}
                            <div className="space-y-2">
                                <label className="text-sm font-medium">负向提示词 (Negative Prompt)</label>
                                <textarea
                                    placeholder="例如：text, speech bubbles, watermark, blurry, extra limbs..."
                                    value={globalNegativePrompt}
                                    onChange={(e) => setGlobalNegativePrompt(e.target.value)}
                                    className="w-full min-h-[80px] p-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-primary resize-y"
                                />
                                <div className="flex justify-between items-center">
                                    <p className="text-xs text-muted-foreground">
                                        这些元素将被强制排除（Avoid）
                                    </p>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="text-xs h-6"
                                        onClick={() => setGlobalNegativePrompt("text, speech bubbles, watermark, blurry, low quality, distorted, ugly, extra limbs, bad anatomy")}
                                    >
                                        填入通用配置
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Video Settings */}
                    <Card>
                        <CardHeader>
                            <CardTitle>视频设置</CardTitle>
                            <CardDescription>配置视频生成的默认参数</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {/* Aspect Ratio */}
                            <div className="space-y-2">
                                <label className="text-sm font-medium">画面比例</label>
                                <select
                                    value={aspectRatio}
                                    onChange={(e) => setAspectRatio(e.target.value)}
                                    className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-primary"
                                >
                                    {ASPECT_RATIOS.map((ratio) => (
                                        <option key={ratio.value} value={ratio.value}>
                                            {ratio.label}
                                        </option>
                                    ))}
                                </select>
                                <p className="text-xs text-muted-foreground">
                                    所有分镜将使用此比例生成图片
                                </p>
                            </div>

                            {/* Video Model */}
                            <div className="space-y-2">
                                <label className="text-sm font-medium">视频生成模型</label>
                                <div className="space-y-2">
                                    {VIDEO_MODELS.map((model) => (
                                        <label
                                            key={model.value}
                                            className={`flex items-start p-3 border rounded-lg cursor-pointer transition-colors ${videoModel === model.value
                                                ? "border-primary bg-primary/5"
                                                : "border-input hover:bg-muted/50"
                                                }`}
                                        >
                                            <input
                                                type="radio"
                                                name="videoModel"
                                                value={model.value}
                                                checked={videoModel === model.value}
                                                onChange={(e) => setVideoModel(e.target.value)}
                                                className="mt-1 mr-3"
                                            />
                                            <div>
                                                <div className="font-medium text-sm">{model.label}</div>
                                                <div className="text-xs text-muted-foreground">{model.description}</div>
                                            </div>
                                        </label>
                                    ))}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    批量生成视频时将使用此模型
                                </p>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Project Info (Read-only) */}
                    <Card>
                        <CardHeader>
                            <CardTitle>项目信息</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">项目名称</span>
                                <span className="font-medium">{project?.name}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">漫画模式</span>
                                <span className="font-medium">
                                    {project?.comicMode === "action" ? "动作模式" : project?.comicMode === "industrial" ? "工业模式" : "普通模式"}
                                </span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">状态</span>
                                <span className="font-medium">{project?.status}</span>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Save Button */}
                    <div className="flex justify-end">
                        <Button onClick={handleSave} disabled={isSaving}>
                            {isSaving ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    保存中...
                                </>
                            ) : (
                                <>
                                    <Save className="mr-2 h-4 w-4" />
                                    保存设置
                                </>
                            )}
                        </Button>
                    </div>
                </div>
            </main>
        </div>
    );
}
