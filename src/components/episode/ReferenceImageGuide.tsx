"use client";

import { useState } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle, useToast, Tabs, TabsList, TabsTrigger, TabsContent, Badge } from "@/components/ui";
import { Users, MapPin, Package, Loader2, X, Sparkles, Image as ImageIcon, CheckCircle2 } from "lucide-react";
import type { ReferenceStatus } from "@/types/reference";

interface ReferenceImageGuideProps {
    episodeId: string;
    referenceStatus: ReferenceStatus;
    onDismiss: () => void;
    onGenerateComplete?: () => void;
}

export function ReferenceImageGuide({
    episodeId,
    referenceStatus,
    onDismiss,
    onGenerateComplete,
}: ReferenceImageGuideProps) {
    const toast = useToast();
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatingResources, setGeneratingResources] = useState<Set<string>>(new Set());
    const [completedResources, setCompletedResources] = useState<Set<string>>(new Set());

    // Don't show if no missing references
    if (!referenceStatus.hasAnyMissing) {
        return null;
    }

    const totalMissing =
        referenceStatus.characters.missing.length +
        referenceStatus.scenes.missing.length +
        referenceStatus.items.missing.length;

    const handleBatchGenerate = async () => {
        setIsGenerating(true);
        setGeneratingResources(new Set());
        setCompletedResources(new Set());

        try {
            const resourcesToGenerate: {
                characters?: string[];
                scenes?: string[];
                items?: string[];
            } = {};

            if (referenceStatus.characters.missing.length > 0) {
                resourcesToGenerate.characters = referenceStatus.characters.missing.map((c) => c.id);
            }
            if (referenceStatus.scenes.missing.length > 0) {
                resourcesToGenerate.scenes = referenceStatus.scenes.missing.map((s) => s.id);
            }
            if (referenceStatus.items.missing.length > 0) {
                resourcesToGenerate.items = referenceStatus.items.missing.map((i) => i.id);
            }

            const res = await fetch(`/api/episodes/${episodeId}/references/batch-generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(resourcesToGenerate),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.message || "批量生成失败");
            }

            const result = await res.json();
            const taskIds = result.data?.taskIds || [];

            // Track all resources being generated
            const allResourceIds = [
                ...(resourcesToGenerate.characters || []),
                ...(resourcesToGenerate.scenes || []),
                ...(resourcesToGenerate.items || []),
            ];
            setGeneratingResources(new Set(allResourceIds));

            toast.success(`已创建 ${taskIds.length} 个生成任务，请查看任务队列`);

            // Note: In a real implementation, you might want to poll task status
            // or use WebSocket to update progress. For now, we'll just show a success message.
            setTimeout(() => {
                setIsGenerating(false);
                setGeneratingResources(new Set());
                onGenerateComplete?.();
            }, 2000);
        } catch (error) {
            const msg = error instanceof Error ? error.message : "批量生成失败";
            toast.error(msg);
            setIsGenerating(false);
            setGeneratingResources(new Set());
        }
    };

    const handleGenerateSingle = async (type: "characters" | "scenes" | "items", resourceId: string) => {
        setGeneratingResources((prev) => new Set([...prev, resourceId]));

        try {
            const resourcesToGenerate: {
                characters?: string[];
                scenes?: string[];
                items?: string[];
            } = { [type]: [resourceId] };

            const res = await fetch(`/api/episodes/${episodeId}/references/batch-generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(resourcesToGenerate),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.message || "生成失败");
            }

            const result = await res.json();
            toast.success("生成任务已创建，请查看任务队列");

            // Mark as completed after a delay (in real implementation, use task status)
            setTimeout(() => {
                setGeneratingResources((prev) => {
                    const next = new Set(prev);
                    next.delete(resourceId);
                    return next;
                });
                setCompletedResources((prev) => new Set([...prev, resourceId]));
            }, 2000);
        } catch (error) {
            const msg = error instanceof Error ? error.message : "生成失败";
            toast.error(msg);
            setGeneratingResources((prev) => {
                const next = new Set(prev);
                next.delete(resourceId);
                return next;
            });
        }
    };

    const getDefaultTab = () => {
        if (referenceStatus.characters.missing.length > 0) return "characters";
        if (referenceStatus.scenes.missing.length > 0) return "scenes";
        if (referenceStatus.items.missing.length > 0) return "items";
        return "characters";
    };

    return (
        <div className="fixed bottom-4 right-4 z-50 w-96 animate-in slide-in-from-bottom-4">
            <Card className="border-primary/20 shadow-lg bg-gradient-to-br from-primary/5 to-transparent">
                <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-primary" />
                            <CardTitle className="text-sm font-medium">需要生成参考图</CardTitle>
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={onDismiss}
                            className="h-6 w-6 p-0"
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                        发现 {totalMissing} 个资源缺少参考图，建议先生成以确保视觉一致性
                    </p>
                </CardHeader>
                <CardContent className="p-0">
                    <Tabs defaultValue={getDefaultTab()} className="w-full">
                        <TabsList className="grid w-full grid-cols-3 h-9 bg-muted/50 p-0.5 rounded-lg mx-4 mb-2">
                            <TabsTrigger
                                value="characters"
                                className="text-xs rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm relative"
                            >
                                角色
                                {referenceStatus.characters.missing.length > 0 && (
                                    <Badge
                                        variant="error"
                                        className="ml-1 h-4 px-1 text-[10px]"
                                    >
                                        {referenceStatus.characters.missing.length}
                                    </Badge>
                                )}
                            </TabsTrigger>
                            <TabsTrigger
                                value="scenes"
                                className="text-xs rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm relative"
                            >
                                场景
                                {referenceStatus.scenes.missing.length > 0 && (
                                    <Badge
                                        variant="error"
                                        className="ml-1 h-4 px-1 text-[10px]"
                                    >
                                        {referenceStatus.scenes.missing.length}
                                    </Badge>
                                )}
                            </TabsTrigger>
                            <TabsTrigger
                                value="items"
                                className="text-xs rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm relative"
                            >
                                物品
                                {referenceStatus.items.missing.length > 0 && (
                                    <Badge
                                        variant="error"
                                        className="ml-1 h-4 px-1 text-[10px]"
                                    >
                                        {referenceStatus.items.missing.length}
                                    </Badge>
                                )}
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="characters" className="px-4 pb-4 space-y-2 max-h-60 overflow-y-auto">
                            {referenceStatus.characters.missing.length === 0 ? (
                                <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
                                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                                    <span>所有角色都有参考图</span>
                                </div>
                            ) : (
                                referenceStatus.characters.missing.map((char) => {
                                    const isGenerating = generatingResources.has(char.id);
                                    const isCompleted = completedResources.has(char.id);
                                    return (
                                        <div
                                            key={char.id}
                                            className="flex items-center justify-between p-2 rounded-lg bg-background/50 border"
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                <Users className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                                <span className="text-sm truncate">{char.name}</span>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => handleGenerateSingle("characters", char.id)}
                                                disabled={isGenerating || isCompleted}
                                                className="h-7 px-2 text-xs flex-shrink-0"
                                            >
                                                {isGenerating ? (
                                                    <Loader2 className="h-3 w-3 animate-spin" />
                                                ) : isCompleted ? (
                                                    <CheckCircle2 className="h-3 w-3 text-green-500" />
                                                ) : (
                                                    <>
                                                        <ImageIcon className="h-3 w-3 mr-1" />
                                                        生成
                                                    </>
                                                )}
                                            </Button>
                                        </div>
                                    );
                                })
                            )}
                        </TabsContent>

                        <TabsContent value="scenes" className="px-4 pb-4 space-y-2 max-h-60 overflow-y-auto">
                            {referenceStatus.scenes.missing.length === 0 ? (
                                <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
                                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                                    <span>所有场景都有参考图</span>
                                </div>
                            ) : (
                                referenceStatus.scenes.missing.map((scene) => {
                                    const isGenerating = generatingResources.has(scene.id);
                                    const isCompleted = completedResources.has(scene.id);
                                    return (
                                        <div
                                            key={scene.id}
                                            className="flex items-center justify-between p-2 rounded-lg bg-background/50 border"
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                                <span className="text-sm truncate">{scene.name}</span>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => handleGenerateSingle("scenes", scene.id)}
                                                disabled={isGenerating || isCompleted}
                                                className="h-7 px-2 text-xs flex-shrink-0"
                                            >
                                                {isGenerating ? (
                                                    <Loader2 className="h-3 w-3 animate-spin" />
                                                ) : isCompleted ? (
                                                    <CheckCircle2 className="h-3 w-3 text-green-500" />
                                                ) : (
                                                    <>
                                                        <ImageIcon className="h-3 w-3 mr-1" />
                                                        生成
                                                    </>
                                                )}
                                            </Button>
                                        </div>
                                    );
                                })
                            )}
                        </TabsContent>

                        <TabsContent value="items" className="px-4 pb-4 space-y-2 max-h-60 overflow-y-auto">
                            {referenceStatus.items.missing.length === 0 ? (
                                <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
                                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                                    <span>所有物品都有参考图</span>
                                </div>
                            ) : (
                                referenceStatus.items.missing.map((item) => {
                                    const isGenerating = generatingResources.has(item.id);
                                    const isCompleted = completedResources.has(item.id);
                                    return (
                                        <div
                                            key={item.id}
                                            className="flex items-center justify-between p-2 rounded-lg bg-background/50 border"
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                <Package className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                                <div className="flex flex-col min-w-0">
                                                    <span className="text-sm truncate">{item.name}</span>
                                                    {item.category && (
                                                        <span className="text-xs text-muted-foreground">
                                                            {item.category}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => handleGenerateSingle("items", item.id)}
                                                disabled={isGenerating || isCompleted}
                                                className="h-7 px-2 text-xs flex-shrink-0"
                                            >
                                                {isGenerating ? (
                                                    <Loader2 className="h-3 w-3 animate-spin" />
                                                ) : isCompleted ? (
                                                    <CheckCircle2 className="h-3 w-3 text-green-500" />
                                                ) : (
                                                    <>
                                                        <ImageIcon className="h-3 w-3 mr-1" />
                                                        生成
                                                    </>
                                                )}
                                            </Button>
                                        </div>
                                    );
                                })
                            )}
                        </TabsContent>
                    </Tabs>

                    <div className="px-4 pb-4 space-y-2 border-t pt-3">
                        <Button
                            variant="default"
                            size="sm"
                            onClick={handleBatchGenerate}
                            disabled={isGenerating}
                            className="w-full"
                        >
                            {isGenerating ? (
                                <>
                                    <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                                    生成中...
                                </>
                            ) : (
                                <>
                                    <Sparkles className="h-3 w-3 mr-2" />
                                    批量生成所有 ({totalMissing})
                                </>
                            )}
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={onDismiss}
                            className="w-full text-xs"
                        >
                            稍后处理
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
