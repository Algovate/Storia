"use client";

import { useEffect, useState } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import type { StoryExpansionOptions } from "@/types/storyExpansion";

interface ExpandStoryOptionsDialogProps {
    open: boolean;
    briefTitle?: string;
    episodeNumber: number;
    isSubmitting?: boolean;
    onCancel: () => void;
    onConfirm: (options: StoryExpansionOptions) => void;
}

const QUICK_INSTRUCTION_TEMPLATES = [
    {
        label: "人物心理",
        template: "强化人物心理描写与动机变化，减少概述性叙述。",
    },
    {
        label: "动作镜头",
        template: "增强动作细节与场面调度，突出镜头感和节奏推进。",
    },
    {
        label: "对白张力",
        template: "加强对白张力，确保每段对话都推动冲突或揭示信息。",
    },
] as const;

export function ExpandStoryOptionsDialog({
    open,
    briefTitle,
    episodeNumber,
    isSubmitting = false,
    onCancel,
    onConfirm,
}: ExpandStoryOptionsDialogProps) {
    const [targetWordCount, setTargetWordCount] = useState<string>("");
    const [includeContext, setIncludeContext] = useState(true);
    const [customInstructions, setCustomInstructions] = useState("");

    useEffect(() => {
        if (!open) return;
        setTargetWordCount("");
        setIncludeContext(true);
        setCustomInstructions("");
    }, [open]);

    const applyTemplate = (template: string) => {
        setCustomInstructions((prev) => {
            if (!prev.trim()) return template;
            return `${prev.trim()}\n${template}`;
        });
    };

    const handleConfirm = () => {
        const parsedWordCount = Number(targetWordCount);
        onConfirm({
            targetWordCount: Number.isFinite(parsedWordCount) && parsedWordCount > 0 ? parsedWordCount : undefined,
            includeContext,
            customInstructions: customInstructions.trim() || undefined,
        });
    };

    return (
        <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onCancel()}>
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>AI 展开剧本设置</DialogTitle>
                    <DialogDescription>
                        第 {episodeNumber} 集 · {briefTitle || "未命名分集"}
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-5 py-2">
                    <div className="space-y-2">
                        <label className="text-sm font-medium">目标字数（可选）</label>
                        <input
                            type="number"
                            min={200}
                            step={50}
                            value={targetWordCount}
                            onChange={(e) => setTargetWordCount(e.target.value)}
                            placeholder="留空则自动按时长估算"
                            className="w-full h-9 rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                        />
                        <p className="text-xs text-muted-foreground">
                            建议 800-1800 字。字数越高，剧情细节和对白会更丰富。
                        </p>
                    </div>

                    <div className="rounded-md border p-3 bg-muted/20">
                        <label className="inline-flex items-center gap-2 text-sm font-medium">
                            <input
                                type="checkbox"
                                checked={includeContext}
                                onChange={(e) => setIncludeContext(e.target.checked)}
                            />
                            包含上下文（剧情弧、章节、角色、地点、前情）
                        </label>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium">补充要求（可选）</label>
                        <Textarea
                            value={customInstructions}
                            onChange={(e) => setCustomInstructions(e.target.value)}
                            rows={5}
                            placeholder="例如：加强反派动机与铺垫；结尾留更强悬念；对白更口语化。"
                        />
                        <div className="flex flex-wrap gap-2">
                            {QUICK_INSTRUCTION_TEMPLATES.map(({ label, template }) => (
                                <Button
                                    key={label}
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => applyTemplate(template)}
                                >
                                    {label}
                                </Button>
                            ))}
                        </div>
                    </div>
                </div>

                <DialogFooter>
                    <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
                        取消
                    </Button>
                    <Button type="button" onClick={handleConfirm} disabled={isSubmitting}>
                        开始扩写
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
