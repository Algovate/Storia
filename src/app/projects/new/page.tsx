"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Input, Textarea, Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui";
import { Header, PageContainer, PageHeader, Breadcrumb } from "@/components/layout";
import { Sparkles, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";

export default function NewProjectPage() {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [comicMode, setComicMode] = useState<"normal" | "action">("normal");

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        try {
            const response = await fetch("/api/projects", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, description, comicMode }),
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
                                        <label className="text-sm font-medium">
                                            漫画模式
                                        </label>
                                        <div className="grid grid-cols-2 gap-4">
                                            <button
                                                type="button"
                                                onClick={() => setComicMode("normal")}
                                                disabled={isLoading}
                                                className={`p-4 rounded-lg border-2 text-left transition-all ${
                                                    comicMode === "normal"
                                                        ? "border-primary bg-primary/5"
                                                        : "border-border hover:border-primary/50"
                                                }`}
                                            >
                                                <div className="font-medium mb-1">普通模式</div>
                                                <div className="text-sm text-muted-foreground">
                                                    适合日常叙事、生活向、轻剧情内容
                                                </div>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setComicMode("action")}
                                                disabled={isLoading}
                                                className={`p-4 rounded-lg border-2 text-left transition-all ${
                                                    comicMode === "action"
                                                        ? "border-primary bg-primary/5"
                                                        : "border-border hover:border-primary/50"
                                                }`}
                                            >
                                                <div className="font-medium mb-1">动作模式</div>
                                                <div className="text-sm text-muted-foreground">
                                                    适合机甲、战斗、动作等高表现力漫画
                                                </div>
                                            </button>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {comicMode === "action"
                                                ? "动作模式将自动添加特效、拟声词和对话气泡，增强动作表现力"
                                                : "普通模式专注于叙事连贯性和角色一致性"}
                                        </p>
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
