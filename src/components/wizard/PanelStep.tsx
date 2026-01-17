"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Loader2, Clapperboard, ArrowLeft, CheckCircle, Square, CheckSquare } from "lucide-react";
import type { AnalyzedScene } from "@/lib/ai/story/types";
import { cn } from "@/lib/infra/utils";

interface PanelStepProps {
    scenes: AnalyzedScene[];
    isGenerating: boolean;
    onGenerate: (indices: number[]) => void;
    onBack: () => void;
}

export function PanelStep({
    scenes,
    isGenerating,
    onGenerate,
    onBack,
}: PanelStepProps) {
    const [selectedScenes, setSelectedScenes] = useState<Set<number>>(
        new Set(scenes.map((_, i) => i))
    );

    const toggleScene = (index: number) => {
        setSelectedScenes((prev) => {
            const next = new Set(prev);
            if (next.has(index)) {
                next.delete(index);
            } else {
                next.add(index);
            }
            return next;
        });
    };

    const selectAll = () => {
        setSelectedScenes(new Set(scenes.map((_, i) => i)));
    };

    const deselectAll = () => {
        setSelectedScenes(new Set());
    };

    const canGenerate = selectedScenes.size > 0;

    return (
        <div className="space-y-6">
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center justify-between">
                        <span>选择要生成分镜的场景</span>
                        <div className="flex items-center gap-2 text-sm font-normal">
                            <button
                                onClick={selectAll}
                                className="text-primary hover:underline"
                            >
                                全选
                            </button>
                            <span className="text-muted-foreground">|</span>
                            <button
                                onClick={deselectAll}
                                className="text-muted-foreground hover:underline"
                            >
                                取消全选
                            </button>
                        </div>
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-2">
                        {scenes.map((scene, index) => (
                            <label
                                key={index}
                                className={cn(
                                    "flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors",
                                    selectedScenes.has(index)
                                        ? "border-primary/50 bg-primary/5"
                                        : "border-border hover:border-muted-foreground/30"
                                )}
                                onClick={() => toggleScene(index)}
                            >
                                {selectedScenes.has(index) ? (
                                    <CheckSquare className="w-4 h-4 text-primary flex-shrink-0" />
                                ) : (
                                    <Square className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                                )}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-mono text-muted-foreground">
                                            场 {index + 1}
                                        </span>
                                        <span className="font-medium text-sm truncate">
                                            {scene.name}
                                        </span>
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-0.5 truncate">
                                        {scene.setting} · {scene.mood}
                                    </p>
                                </div>
                            </label>
                        ))}
                    </div>

                    <div className="mt-6 p-4 rounded-lg bg-muted/50 border">
                        <div className="flex items-center gap-3">
                            <CheckCircle className="w-5 h-5 text-primary" />
                            <div>
                                <p className="font-medium text-sm">准备就绪</p>
                                <p className="text-xs text-muted-foreground">
                                    已选择 {selectedScenes.size} 个场景，点击生成后，系统将为每个场景创建视觉分镜。
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="mt-6 flex justify-between">
                        <Button variant="outline" onClick={onBack} disabled={isGenerating}>
                            <ArrowLeft className="w-4 h-4 mr-2" />
                            返回
                        </Button>
                        <Button
                            onClick={() => onGenerate(Array.from(selectedScenes).sort((a, b) => a - b))}
                            disabled={!canGenerate || isGenerating}
                            size="lg"
                        >
                            {isGenerating ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    生成中...
                                </>
                            ) : (
                                <>
                                    <Clapperboard className="w-4 h-4 mr-2" />
                                    生成分镜
                                </>
                            )}
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
