"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Card, CardHeader, CardTitle, CardDescription, CardContent, Input } from "@/components/ui";
import { ArrowLeft, Users, Loader2, Check, Wand2, AlertCircle } from "lucide-react";

interface CharactersPageProps {
    params: Promise<{ id: string }>;
}

export default function CharactersPage({ params }: CharactersPageProps) {
    const router = useRouter();
    const [projectId, setProjectId] = useState<string>("");
    const [isLoading, setIsLoading] = useState(true);
    const [project, setProject] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);
    const [generatingRef, setGeneratingRef] = useState<string | null>(null);

    // Resolve params
    useEffect(() => {
        params.then(p => setProjectId(p.id));
    }, [params]);

    // Fetch project data
    useEffect(() => {
        if (!projectId) return;

        async function fetchProject() {
            try {
                const res = await fetch(`/api/projects/${projectId}`);
                if (!res.ok) throw new Error("Failed to fetch project");
                const data = await res.json();
                setProject(data);
            } catch (err) {
                setError("加载项目失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId]);

    async function handleGenerateReference(characterId: string) {
        setGeneratingRef(characterId);
        setError(null);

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

            // Refresh project data
            const projectRes = await fetch(`/api/projects/${projectId}`);
            const data = await projectRes.json();
            setProject(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : "生成失败");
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

            // Refresh project data
            const res = await fetch(`/api/projects/${projectId}`);
            const data = await res.json();
            setProject(data);
        } catch (err) {
            setError("确认失败");
        }
    }

    function handleContinue() {
        router.push(`/projects/${projectId}/storyboard`);
    }

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
            </div>
        );
    }

    const characters = project?.characters || [];
    const allConfirmed = characters.length > 0 && characters.every(
        (c: any) => c.referenceImage?.isConfirmed
    );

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
                            <Users className="h-6 w-6 text-primary-500" />
                            角色确认
                        </h2>
                        <p className="mt-2 text-muted-foreground">
                            确认角色设定并生成角色母图，确保后续生成的一致性
                        </p>
                    </div>

                    {error && (
                        <div className="mb-6 p-4 rounded-lg bg-red-50 text-red-600 flex items-center gap-2 dark:bg-red-900/20 dark:text-red-400">
                            <AlertCircle className="h-5 w-5 shrink-0" />
                            {error}
                        </div>
                    )}

                    {characters.length === 0 ? (
                        <Card>
                            <CardContent className="py-12 text-center">
                                <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                                    <Users className="h-8 w-8 text-muted-foreground" />
                                </div>
                                <p className="text-muted-foreground mb-4">
                                    还没有识别的角色<br />
                                    请先完成故事解析
                                </p>
                                <Link href={`/projects/${projectId}/story`}>
                                    <Button>返回故事输入</Button>
                                </Link>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="space-y-6">
                            {characters.map((character: any) => (
                                <Card key={character.id}>
                                    <CardHeader>
                                        <div className="flex items-start justify-between">
                                            <div>
                                                <CardTitle className="flex items-center gap-2">
                                                    {character.name}
                                                    {character.isMain && (
                                                        <span className="text-xs bg-primary-100 text-primary-600 px-2 py-0.5 rounded-full dark:bg-primary-900 dark:text-primary-400">
                                                            主角
                                                        </span>
                                                    )}
                                                </CardTitle>
                                                <CardDescription>{character.description}</CardDescription>
                                            </div>
                                            {character.referenceImage?.isConfirmed && (
                                                <div className="flex items-center gap-1 text-green-600 text-sm">
                                                    <Check className="h-4 w-4" />
                                                    已确认
                                                </div>
                                            )}
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            {/* Character details */}
                                            <div className="space-y-3">
                                                <div>
                                                    <label className="text-sm font-medium text-muted-foreground">外貌</label>
                                                    <p className="text-sm mt-1">{character.appearance}</p>
                                                </div>
                                                <div>
                                                    <label className="text-sm font-medium text-muted-foreground">服装</label>
                                                    <p className="text-sm mt-1">{character.clothing}</p>
                                                </div>
                                                <div>
                                                    <label className="text-sm font-medium text-muted-foreground">配色</label>
                                                    <p className="text-sm mt-1">{character.colors}</p>
                                                </div>
                                            </div>

                                            {/* Reference image */}
                                            <div className="space-y-3">
                                                <label className="text-sm font-medium text-muted-foreground">角色母图</label>
                                                <div className="aspect-square rounded-lg bg-muted flex items-center justify-center overflow-hidden">
                                                    {character.referenceImage?.imageUrl ? (
                                                        <img
                                                            src={character.referenceImage.imageUrl}
                                                            alt={character.name}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    ) : (
                                                        <div className="text-center p-4">
                                                            <Wand2 className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                                                            <p className="text-sm text-muted-foreground">
                                                                生成角色标准形象
                                                            </p>
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="flex gap-2">
                                                    <Button
                                                        variant="outline"
                                                        className="flex-1"
                                                        onClick={() => handleGenerateReference(character.id)}
                                                        disabled={generatingRef === character.id}
                                                    >
                                                        {generatingRef === character.id ? (
                                                            <>
                                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                                生成中...
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Wand2 className="mr-2 h-4 w-4" />
                                                                {character.referenceImage ? "重新生成" : "生成母图"}
                                                            </>
                                                        )}
                                                    </Button>
                                                    {character.referenceImage && !character.referenceImage.isConfirmed && (
                                                        <Button
                                                            className="flex-1"
                                                            onClick={() => handleConfirmReference(character.id)}
                                                        >
                                                            <Check className="mr-2 h-4 w-4" />
                                                            确认使用
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}

                            {/* Continue button */}
                            <div className="flex justify-end pt-4">
                                <Button
                                    onClick={handleContinue}
                                    disabled={!allConfirmed}
                                    size="lg"
                                >
                                    继续到分镜编辑
                                </Button>
                            </div>

                            {!allConfirmed && (
                                <p className="text-sm text-muted-foreground text-center">
                                    请为所有角色生成并确认母图后继续
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
