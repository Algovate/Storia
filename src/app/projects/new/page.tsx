"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Input, Textarea, Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui";
import { ArrowLeft, Sparkles, Loader2 } from "lucide-react";

export default function NewProjectPage() {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        const formData = new FormData(e.currentTarget);
        const name = formData.get("name") as string;
        const description = formData.get("description") as string;

        try {
            const response = await fetch("/api/projects", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, description }),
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
        <div className="min-h-screen bg-background/50 relative">
            {/* Ambient Background */}
            <div className="fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/5 via-background to-background pointer-events-none" />

            {/* Header */}
            <header className="border-b bg-background/80 backdrop-blur-md sticky top-0 z-50 supports-[backdrop-filter]:bg-background/60">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex h-16 items-center gap-4">
                        <Link
                            href="/"
                            className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors group"
                        >
                            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform" />
                            <span>返回</span>
                        </Link>
                    </div>
                </div>
            </header>

            {/* Main content */}
            <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-16">
                <div className="max-w-lg mx-auto">
                    <div className="text-center mb-8">
                        <div className="inline-flex h-16 w-16 rounded-2xl gradient-primary items-center justify-center mb-4">
                            <Sparkles className="h-8 w-8 text-white" />
                        </div>
                        <h1 className="text-3xl font-bold tracking-tight">创建新项目</h1>
                        <p className="mt-2 text-muted-foreground">
                            开始创建你的一致性漫画作品
                        </p>
                    </div>

                    <Card>
                        <form onSubmit={handleSubmit}>
                            <CardHeader>
                                <CardTitle>项目信息</CardTitle>
                                <CardDescription>
                                    为你的漫画项目起一个名字
                                </CardDescription>
                            </CardHeader>

                            <CardContent className="space-y-4">
                                {error && (
                                    <div className="p-3 rounded-lg bg-red-50 text-red-600 text-sm dark:bg-red-900/20 dark:text-red-400">
                                        {error}
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <label htmlFor="name" className="text-sm font-medium">
                                        项目名称 <span className="text-red-500">*</span>
                                    </label>
                                    <Input
                                        id="name"
                                        name="name"
                                        placeholder="例如：小灯泡的故事"
                                        required
                                        maxLength={100}
                                        disabled={isLoading}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label htmlFor="description" className="text-sm font-medium">
                                        项目描述
                                    </label>
                                    <Textarea
                                        id="description"
                                        name="description"
                                        placeholder="简单描述你的漫画故事..."
                                        maxLength={500}
                                        disabled={isLoading}
                                        className="min-h-[100px]"
                                    />
                                </div>
                            </CardContent>

                            <CardFooter className="flex justify-end gap-3">
                                <Link href="/">
                                    <Button type="button" variant="outline" disabled={isLoading}>
                                        取消
                                    </Button>
                                </Link>
                                <Button type="submit" disabled={isLoading}>
                                    {isLoading ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            创建中...
                                        </>
                                    ) : (
                                        "创建项目"
                                    )}
                                </Button>
                            </CardFooter>
                        </form>
                    </Card>
                </div>
            </main>
        </div>
    );
}
