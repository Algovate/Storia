"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Input, Textarea, Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui";
import { Header, PageContainer, PageHeader, Breadcrumb } from "@/components/layout";
import { STYLE_PRESETS } from "@/lib/constants";
import { Sparkles, Loader2, AlertCircle, CheckCircle2, Zap, Volume2, Palette } from "lucide-react";

export default function NewProjectPage() {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [ttsModel, setTtsModel] = useState("volcengine");
    const [imageStyle, setImageStyle] = useState("");

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        try {
            const response = await fetch("/api/projects", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, description, ttsModel, imageStyle }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "创建项目失败");
            }

            const project = await response.json();
            router.push(`/projects/${project.id}`);
        } catch (err) {
            setError(err instanceof Error ? err.message : "创建项目失败");
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <div className="min-h-screen bg-background">
            <Header showNewProject={false} />

            <main className="py-8 md:py-12">
                <PageContainer maxWidth="lg">
                    <Breadcrumb items={[{ label: "创建新项目" }]} className="mb-6" />

                    <PageHeader
                        title="创建新项目"
                        description="为你的漫画项目起一个名字，开始创作一致性漫画故事"
                        icon={Sparkles}
                    />

                    <div className="max-w-2xl mx-auto">
                        <Card>
                            <form onSubmit={handleSubmit}>
                                <CardHeader>
                                    <CardTitle>项目信息</CardTitle>
                                    <CardDescription>
                                        填写基本信息，稍后可以在项目中继续完善
                                    </CardDescription>
                                </CardHeader>

                                <CardContent className="space-y-6">
                                    {error && (
                                        <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-start gap-3">
                                            <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                                            <div className="flex-1">
                                                <p className="text-sm font-medium text-red-600 dark:text-red-400">创建失败</p>
                                                <p className="text-sm text-red-600/80 dark:text-red-400/80 mt-1">{error}</p>
                                            </div>
                                        </div>
                                    )}

                                    <div className="space-y-2">
                                        <label htmlFor="name" className="text-sm font-medium">
                                            项目名称 <span className="text-red-500">*</span>
                                        </label>
                                        <Input
                                            id="name"
                                            name="name"
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            placeholder="例如：小灯泡的故事"
                                            required
                                            maxLength={100}
                                            disabled={isLoading}
                                            className="h-11"
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            {name.length}/100 字符
                                        </p>
                                    </div>

                                    <div className="space-y-2">
                                        <label htmlFor="description" className="text-sm font-medium">
                                            项目描述 <span className="text-muted-foreground">(可选)</span>
                                        </label>
                                        <Textarea
                                            id="description"
                                            name="description"
                                            value={description}
                                            onChange={(e) => setDescription(e.target.value)}
                                            placeholder="简单描述你的漫画故事，帮助 AI 更好地理解你的创作意图..."
                                            maxLength={500}
                                            disabled={isLoading}
                                            className="min-h-[120px]"
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            {description.length}/500 字符
                                        </p>
                                    </div>



                                    <div className="space-y-3">
                                        <label className="text-sm font-medium flex items-center gap-2">
                                            <Palette className="h-4 w-4" />
                                            美术风格 <span className="text-muted-foreground font-normal">(可选)</span>
                                        </label>
                                        <div className="space-y-3">
                                            <Input
                                                value={imageStyle}
                                                onChange={(e) => setImageStyle(e.target.value)}
                                                placeholder="输入自定义风格描述，例如：Cinematic, Watercolor..."
                                                disabled={isLoading}
                                                className="h-11"
                                            />
                                            <div className="flex flex-wrap gap-2">
                                                {STYLE_PRESETS.map((preset) => (
                                                    <button
                                                        key={preset.value}
                                                        type="button"
                                                        onClick={() => setImageStyle(preset.value)}
                                                        className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${imageStyle === preset.value
                                                            ? "bg-primary text-primary-foreground shadow-sm"
                                                            : "bg-muted/50 hover:bg-muted text-foreground"
                                                            }`}
                                                    >
                                                        <span
                                                            className="w-2.5 h-2.5 rounded-full"
                                                            style={{ backgroundColor: preset.color }}
                                                        />
                                                        {preset.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-3">
                                        <label className="text-sm font-medium flex items-center gap-2">
                                            <Volume2 className="h-4 w-4" />
                                            语音合成模型 <span className="text-xs text-muted-foreground font-normal">(创建后不可修改)</span>
                                        </label>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div
                                                onClick={() => setTtsModel("volcengine")}
                                                className={`cursor-pointer flex items-start gap-3 p-3 rounded-xl border-2 text-left transition-all ${ttsModel === "volcengine"
                                                    ? "border-primary bg-primary/5"
                                                    : "border-transparent bg-muted/30 hover:bg-muted/50"
                                                    }`}
                                            >
                                                <div className={`p-2 rounded-lg ${ttsModel === "volcengine" ? "bg-primary/20" : "bg-muted"}`}>
                                                    <Sparkles className={`h-4 w-4 ${ttsModel === "volcengine" ? "text-primary" : "text-muted-foreground"}`} />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-medium text-sm">火山引擎 (推荐)</span>
                                                    </div>
                                                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                                                        300+ 种高品质大模型音色，支持自然情感演绎和方言
                                                    </p>
                                                </div>
                                            </div>

                                            <div
                                                onClick={() => setTtsModel("gemini")}
                                                className={`cursor-pointer flex items-start gap-3 p-3 rounded-xl border-2 text-left transition-all ${ttsModel === "gemini"
                                                    ? "border-primary bg-primary/5"
                                                    : "border-transparent bg-muted/30 hover:bg-muted/50"
                                                    }`}
                                            >
                                                <div className={`p-2 rounded-lg ${ttsModel === "gemini" ? "bg-primary/20" : "bg-muted"}`}>
                                                    <Zap className={`h-4 w-4 ${ttsModel === "gemini" ? "text-primary" : "text-muted-foreground"}`} />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-medium text-sm">Gemini TTS</span>
                                                    </div>
                                                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                                                        Google Gemini 语音模型，支持多语言
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Tips */}
                                    <div className="p-4 rounded-lg bg-muted/50 border border-border">
                                        <div className="flex items-start gap-3">
                                            <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                                            <div className="flex-1 space-y-1">
                                                <p className="text-sm font-medium">提示</p>
                                                <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                                                    <li>项目名称应该简洁明了，便于识别</li>
                                                    <li>描述可以帮助 AI 更好地理解故事背景和风格</li>
                                                    <li>创建后可以随时修改项目信息</li>
                                                </ul>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>

                                <CardFooter className="flex justify-end gap-3 border-t">
                                    <Link href="/">
                                        <Button type="button" variant="outline" disabled={isLoading}>
                                            取消
                                        </Button>
                                    </Link>
                                    <Button type="submit" disabled={isLoading || !name.trim()}>
                                        {isLoading ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                创建中...
                                            </>
                                        ) : (
                                            <>
                                                <Sparkles className="mr-2 h-4 w-4" />
                                                创建项目
                                            </>
                                        )}
                                    </Button>
                                </CardFooter>
                            </form>
                        </Card>
                    </div>
                </PageContainer>
            </main>
        </div>
    );
}

