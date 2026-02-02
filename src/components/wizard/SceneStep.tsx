"use client";

import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/Input";
import { Loader2, Sparkles, Trash2, MapPin, ArrowRight, ArrowLeft, Merge } from "lucide-react";
import type { AnalyzedScene } from "@/lib/ai/story/types";
import { cn } from "@/lib/infra/utils";

interface SceneStepProps {
    scenes: AnalyzedScene[];
    onScenesChange: (scenes: AnalyzedScene[]) => void;
    isSplitting: boolean;
    onSplit: () => void;
    onNext: () => void;
    onBack: () => void;
}

export function SceneStep({
    scenes,
    onScenesChange,
    isSplitting,
    onSplit,
    onNext,
    onBack,
}: SceneStepProps) {
    const updateScene = (index: number, field: keyof AnalyzedScene, value: string) => {
        const updated = [...scenes];
        updated[index] = { ...updated[index], [field]: value };
        onScenesChange(updated);
    };

    const removeScene = (index: number) => {
        onScenesChange(scenes.filter((_, i) => i !== index));
    };

    const mergeWithPrevious = (index: number) => {
        if (index === 0) return;
        const updated = [...scenes];
        const prev = updated[index - 1];
        const curr = updated[index];
        // Merge descriptions
        updated[index - 1] = {
            ...prev,
            description: `${prev.description}\n\n${curr.description}`,
        };
        updated.splice(index, 1);
        onScenesChange(updated);
    };

    const canProceed = scenes.length > 0;

    return (
        <div className="space-y-6">
            {/* Generate Section */}
            {scenes.length === 0 && (
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">拆分场景结构</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm text-muted-foreground mb-4">
                            根据节拍和故事内容，系统将自动将故事拆分为独立的场景，每个场景代表一个时空单位。
                        </p>
                        <Button onClick={onSplit} disabled={isSplitting}>
                            {isSplitting ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    拆分中...
                                </>
                            ) : (
                                <>
                                    <Sparkles className="w-4 h-4 mr-2" />
                                    拆分场景
                                </>
                            )}
                        </Button>
                    </CardContent>
                </Card>
            )}

            {/* Scene Timeline */}
            {scenes.length > 0 && (
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center justify-between">
                            <span>场景时间线</span>
                            <span className="text-sm font-normal text-muted-foreground">
                                {scenes.length} 个场景
                            </span>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="relative">
                            {/* Vertical line */}
                            <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-border" />

                            <div className="space-y-4">
                                {scenes.map((scene, index) => (
                                    <div key={index} className="relative pl-10">
                                        {/* Timeline dot */}
                                        <div
                                            className={cn(
                                                "absolute left-2 top-4 w-4 h-4 rounded-full border-2 bg-background",
                                                "border-primary"
                                            )}
                                        />

                                        <div className="p-4 rounded-lg border bg-card hover:border-primary/30 transition-colors group">
                                            <div className="flex items-start justify-between gap-2 mb-3">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-mono text-muted-foreground">
                                                        场 {index + 1}
                                                    </span>
                                                    <Input
                                                        value={scene.name ?? ""}
                                                        onChange={(e) => updateScene(index, "name", e.target.value)}
                                                        className="font-medium h-7 text-sm w-40"
                                                        placeholder="场景名"
                                                    />
                                                </div>
                                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    {index > 0 && (
                                                        <button
                                                            onClick={() => mergeWithPrevious(index)}
                                                            className="p-1 rounded hover:bg-muted text-muted-foreground"
                                                            title="合并到上一场"
                                                        >
                                                            <Merge className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={() => removeScene(index)}
                                                        className="p-1 rounded hover:bg-destructive/10 text-destructive"
                                                        title="删除场景"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="grid gap-2 sm:grid-cols-2">
                                                <div className="flex items-center gap-2 text-sm">
                                                    <MapPin className="w-3.5 h-3.5 text-muted-foreground" />
                                                    <Input
                                                        value={scene.setting ?? ""}
                                                        onChange={(e) => updateScene(index, "setting", e.target.value)}
                                                        className="h-7 text-xs"
                                                        placeholder="地点"
                                                    />
                                                </div>
                                                <Input
                                                    value={scene.mood ?? ""}
                                                    onChange={(e) => updateScene(index, "mood", e.target.value)}
                                                    className="h-7 text-xs"
                                                    placeholder="氛围"
                                                />
                                            </div>

                                            <p className="mt-2 text-xs text-muted-foreground line-clamp-2">
                                                {scene.description}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="mt-6 flex justify-between">
                            <Button variant="outline" onClick={onBack}>
                                <ArrowLeft className="w-4 h-4 mr-2" />
                                返回
                            </Button>
                            <Button onClick={onNext} disabled={!canProceed}>
                                确认场景
                                <ArrowRight className="w-4 h-4 ml-2" />
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
