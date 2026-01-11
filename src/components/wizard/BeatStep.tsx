"use client";

import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui";
import { Loader2, Sparkles, Trash2, GripVertical, ArrowRight, ArrowLeft, Plus } from "lucide-react";
import type { ScriptBeat } from "@/types/script";
import { cn } from "@/lib/utils";

interface BeatStepProps {
    beats: ScriptBeat[];
    onBeatsChange: (beats: ScriptBeat[]) => void;
    isGenerating: boolean;
    onGenerate: () => void;
    onNext: () => void;
    onBack: () => void;
}

export function BeatStep({
    beats,
    onBeatsChange,
    isGenerating,
    onGenerate,
    onNext,
    onBack,
}: BeatStepProps) {
    const updateBeat = (index: number, field: keyof ScriptBeat, value: string) => {
        const updated = [...beats];
        updated[index] = { ...updated[index], [field]: value };
        onBeatsChange(updated);
    };

    const removeBeat = (index: number) => {
        onBeatsChange(beats.filter((_, i) => i !== index));
    };

    const addBeat = () => {
        const newBeat: ScriptBeat = {
            id: `beat-${Date.now()}`,
            title: "新节拍",
            summary: "",
        };
        onBeatsChange([...beats, newBeat]);
    };

    const canProceed = beats.length > 0;

    return (
        <div className="space-y-6">
            {/* Generate Section */}
            {beats.length === 0 && (
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">生成剧情节拍</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm text-muted-foreground mb-4">
                            节拍是故事的骨架，AI 会将您的故事拆分为关键剧情点。您可以在生成后进行编辑、删除或重新排序。
                        </p>
                        <Button onClick={onGenerate} disabled={isGenerating}>
                            {isGenerating ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    生成中...
                                </>
                            ) : (
                                <>
                                    <Sparkles className="w-4 h-4 mr-2" />
                                    生成节拍
                                </>
                            )}
                        </Button>
                    </CardContent>
                </Card>
            )}

            {/* Beat List */}
            {beats.length > 0 && (
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center justify-between">
                            <span>节拍列表</span>
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-normal text-muted-foreground">
                                    {beats.length} 个节拍
                                </span>
                                <Button variant="outline" size="sm" onClick={addBeat}>
                                    <Plus className="w-3 h-3 mr-1" />
                                    添加
                                </Button>
                            </div>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-3">
                            {beats.map((beat, index) => (
                                <div
                                    key={beat.id}
                                    className="flex items-start gap-3 p-3 rounded-lg border bg-card hover:border-primary/30 transition-colors group"
                                >
                                    <div className="flex items-center gap-2 pt-1 text-muted-foreground">
                                        <GripVertical className="w-4 h-4 cursor-move" />
                                        <span className="text-xs font-mono w-6">{index + 1}</span>
                                    </div>
                                    <div className="flex-1 space-y-2">
                                        <Input
                                            value={beat.title}
                                            onChange={(e) => updateBeat(index, "title", e.target.value)}
                                            className="font-medium h-8"
                                            placeholder="节拍标题"
                                        />
                                        <Textarea
                                            value={beat.summary}
                                            onChange={(e) => updateBeat(index, "summary", e.target.value)}
                                            className="text-sm min-h-[60px] resize-none"
                                            placeholder="节拍摘要..."
                                        />
                                        {beat.cameraHint && (
                                            <Input
                                                value={beat.cameraHint || ""}
                                                onChange={(e) => updateBeat(index, "cameraHint", e.target.value)}
                                                className="text-xs h-7 text-muted-foreground"
                                                placeholder="镜头建议（可选）"
                                            />
                                        )}
                                    </div>
                                    <button
                                        onClick={() => removeBeat(index)}
                                        className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-destructive/10 text-destructive transition-opacity"
                                        title="删除节拍"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>

                        <div className="mt-6 flex justify-between">
                            <Button variant="outline" onClick={onBack}>
                                <ArrowLeft className="w-4 h-4 mr-2" />
                                返回
                            </Button>
                            <Button onClick={onNext} disabled={!canProceed}>
                                确认节拍
                                <ArrowRight className="w-4 h-4 ml-2" />
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
