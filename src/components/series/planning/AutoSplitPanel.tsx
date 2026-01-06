"use client";

import { useState } from "react";
import { Loader2, Wand2, Settings2 } from "lucide-react";
import { Button, Textarea, Label } from "@/components/ui";
import { useToast } from "@/components/ui";
import type { AutoSplitRequest, EpisodeBrief } from "@/types/planning";

interface AutoSplitPanelProps {
    seriesId: string;
    onBriefsGenerated: (briefs: EpisodeBrief[]) => void;
    onCancel?: () => void;
    initialText?: string;
}

type SplitStrategy = "plot_points" | "even" | "hybrid";

const STRATEGY_OPTIONS: Array<{ value: SplitStrategy; label: string; description: string }> = [
    { value: "hybrid", label: "智能混合", description: "综合剧情节点和篇幅平衡" },
    { value: "plot_points", label: "剧情节点", description: "在转折点和高潮处拆分" },
    { value: "even", label: "均匀分配", description: "平均分配内容到各集" },
];

export function AutoSplitPanel({ seriesId, onBriefsGenerated, onCancel, initialText }: AutoSplitPanelProps) {
    const toast = useToast();
    const [isExpanded, setIsExpanded] = useState(true); // Default to expanded when rendered in split view
    const [isLoading, setIsLoading] = useState(false);
    const [rawText, setRawText] = useState(initialText || "");
    const [targetEpisodes, setTargetEpisodes] = useState<number | undefined>();
    const [targetDuration, setTargetDuration] = useState<number | undefined>();
    const [splitStrategy, setSplitStrategy] = useState<SplitStrategy>("hybrid");

    const handleAutoSplit = async () => {
        if (!rawText.trim() || rawText.length < 100) {
            toast.error("请输入至少100字的故事内容");
            return;
        }

        setIsLoading(true);
        try {
            const request: AutoSplitRequest = {
                rawText: rawText.trim(),
                targetEpisodes,
                targetDuration,
                splitStrategy,
            };

            const res = await fetch(`/api/series/${seriesId}/episodes/auto-split`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(request),
            });

            if (!res.ok) {
                const error = await res.json();
                throw new Error(error.error || "分集生成失败");
            }

            const data = await res.json();
            toast.success(`成功生成 ${data.briefs.length} 个分集规划`);
            onBriefsGenerated(data.briefs);
            setRawText("");
            setIsExpanded(false);
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "分集生成失败");
        } finally {
            setIsLoading(false);
        }
    };

    if (!isExpanded) {
        return (
            <div className="border-2 border-dashed rounded-xl p-6 bg-card/50 hover:border-primary/50 transition-colors">
                <div className="text-center">
                    <Wand2 className="h-8 w-8 mx-auto mb-3 text-muted-foreground" />
                    <h3 className="font-medium mb-2">AI 自动分集</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                        输入长故事或大纲，AI 将自动拆分为多集剧集规划
                    </p>
                    <Button onClick={() => setIsExpanded(true)}>
                        <Wand2 className="h-4 w-4 mr-2" />
                        开始分集
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="border rounded-xl p-6 bg-card space-y-6">
            <div className="flex justify-between items-start">
                <div>
                    <h3 className="font-medium flex items-center gap-2">
                        <Wand2 className="h-5 w-5" />
                        AI 自动分集
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">
                        输入完整故事或详细大纲，AI 将分析并生成分集规划
                    </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setIsExpanded(false)}>
                    收起
                </Button>
            </div>

            {/* Story Input */}
            <div className="space-y-2">
                <Label>故事内容 / 大纲</Label>
                <Textarea
                    placeholder="粘贴您的长故事或详细大纲（至少100字）..."
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    className="min-h-[200px] resize-y"
                />
                <div className="text-xs text-muted-foreground text-right">
                    {rawText.length} 字
                </div>
            </div>

            {/* Configuration */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                    <Label className="flex items-center gap-1">
                        <Settings2 className="h-3.5 w-3.5" />
                        目标集数（可选）
                    </Label>
                    <input
                        type="number"
                        min={1}
                        max={50}
                        placeholder="自动计算"
                        value={targetEpisodes || ""}
                        onChange={(e) => setTargetEpisodes(e.target.value ? parseInt(e.target.value) : undefined)}
                        className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                    />
                </div>

                <div className="space-y-2">
                    <Label>单集时长（分钟，可选）</Label>
                    <input
                        type="number"
                        min={1}
                        max={60}
                        placeholder="自动计算"
                        value={targetDuration || ""}
                        onChange={(e) => setTargetDuration(e.target.value ? parseInt(e.target.value) : undefined)}
                        className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                    />
                </div>

                <div className="space-y-2">
                    <Label>拆分策略</Label>
                    <select
                        value={splitStrategy}
                        onChange={(e) => setSplitStrategy(e.target.value as SplitStrategy)}
                        className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                    >
                        {STRATEGY_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label} - {opt.description}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3">
                <Button variant="outline" onClick={() => onCancel ? onCancel() : setIsExpanded(false)} disabled={isLoading}>
                    取消
                </Button>
                <Button onClick={handleAutoSplit} disabled={isLoading || rawText.length < 100}>
                    {isLoading ? (
                        <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            AI 分析中...
                        </>
                    ) : (
                        <>
                            <Wand2 className="h-4 w-4 mr-2" />
                            生成分集规划
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
}
