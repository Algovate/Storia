"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import type { EpisodeBrief, EpisodeBriefStatus } from "@/types/planning";
import type { StoryExpansionOptions } from "@/types/storyExpansion";

type WorkbenchFocusArea = "edit" | "expand";

interface BriefExpansionWorkbenchDialogProps {
    open: boolean;
    brief: EpisodeBrief | null;
    focusArea?: WorkbenchFocusArea;
    isExpanding?: boolean;
    onClose: () => void;
    onSave: (id: string, data: Partial<EpisodeBrief>) => Promise<boolean>;
    onStartExpand: (brief: EpisodeBrief, options: StoryExpansionOptions) => Promise<void>;
}

const STATUS_OPTIONS: Array<{ value: EpisodeBriefStatus; label: string; color: string }> = [
    { value: "draft", label: "草稿", color: "bg-muted text-muted-foreground" },
    { value: "approved", label: "已审核", color: "bg-green-500/10 text-green-600" },
    { value: "generated", label: "已生成", color: "bg-blue-500/10 text-blue-600" },
];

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

export function BriefExpansionWorkbenchDialog({
    open,
    brief,
    focusArea = "edit",
    isExpanding = false,
    onClose,
    onSave,
    onStartExpand,
}: BriefExpansionWorkbenchDialogProps) {
    const [formState, setFormState] = useState({
        title: "",
        synopsis: "",
        goal: "",
        hook: "",
        cliffhanger: "",
        status: "draft" as EpisodeBriefStatus,
    });
    const [targetWordCount, setTargetWordCount] = useState<string>("");
    const [includeContext, setIncludeContext] = useState(true);
    const [customInstructions, setCustomInstructions] = useState("");
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (!brief || !open) return;
        setFormState({
            title: brief.title || "",
            synopsis: brief.synopsis || "",
            goal: brief.goal || "",
            hook: brief.hook || "",
            cliffhanger: brief.cliffhanger || "",
            status: brief.status,
        });
        setTargetWordCount("");
        setIncludeContext(true);
        setCustomInstructions("");
    }, [brief, open]);

    const updateField = <K extends keyof typeof formState>(field: K, value: (typeof formState)[K]) => {
        setFormState((prev) => ({ ...prev, [field]: value }));
    };

    const applyTemplate = (template: string) => {
        setCustomInstructions((prev) => {
            if (!prev.trim()) return template;
            return `${prev.trim()}\n${template}`;
        });
    };

    const hasDraftChanges = useMemo(() => {
        if (!brief) return false;
        return (
            formState.title !== (brief.title || "") ||
            formState.synopsis !== (brief.synopsis || "") ||
            formState.goal !== (brief.goal || "") ||
            formState.hook !== (brief.hook || "") ||
            formState.cliffhanger !== (brief.cliffhanger || "") ||
            formState.status !== brief.status
        );
    }, [brief, formState]);

    const handleSave = async (): Promise<boolean> => {
        if (!brief) return false;
        setIsSaving(true);
        try {
            return await onSave(brief.id, formState);
        } finally {
            setIsSaving(false);
        }
    };

    const handleStartExpand = async () => {
        if (!brief) return;

        let canContinue = true;
        if (hasDraftChanges) {
            canContinue = await handleSave();
        }
        if (!canContinue) return;

        const parsedWordCount = Number(targetWordCount);
        await onStartExpand(brief, {
            targetWordCount: Number.isFinite(parsedWordCount) && parsedWordCount > 0 ? parsedWordCount : undefined,
            includeContext,
            customInstructions: customInstructions.trim() || undefined,
        });
    };

    if (!brief) return null;

    return (
        <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
            <DialogContent className="sm:max-w-6xl h-[86vh] flex flex-col p-0">
                <DialogHeader className="px-6 pt-6 pb-4 border-b">
                    <DialogTitle>分集编辑与 AI 展开工作台</DialogTitle>
                    <DialogDescription>
                        第 {brief.episodeNumber} 集 · {brief.title || "未命名分集"}
                    </DialogDescription>
                </DialogHeader>

                <div className="grid grid-cols-12 gap-0 flex-1 min-h-0">
                    <section className="col-span-7 border-r px-6 py-5 overflow-y-auto space-y-5">
                        <div className="flex items-center justify-between gap-3">
                            <h3 className="text-sm font-semibold">分集编辑</h3>
                            {focusArea === "edit" && (
                                <span className="text-xs px-2 py-1 rounded bg-primary/10 text-primary">当前焦点</span>
                            )}
                        </div>

                        <div className="flex gap-2 flex-wrap">
                            {STATUS_OPTIONS.map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => updateField("status", opt.value)}
                                    className={`px-3 py-1 text-xs rounded-full border transition-all ${
                                        formState.status === opt.value
                                            ? `${opt.color} border-current font-medium`
                                            : "border-transparent hover:bg-muted"
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                            {brief.splitMethod === "ai" && (
                                <span className="text-xs px-2 py-1 rounded-full bg-purple-500/10 text-purple-600 border border-purple-500/20 inline-flex items-center gap-1">
                                    <Sparkles className="h-3 w-3" />
                                    AI 生成
                                </span>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="brief-title">分集标题</Label>
                            <Input
                                id="brief-title"
                                placeholder={`第 ${brief.episodeNumber} 集`}
                                value={formState.title}
                                onChange={(event) => updateField("title", event.target.value)}
                            />
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="brief-synopsis">剧情简介</Label>
                                <span className="text-xs text-muted-foreground">{formState.synopsis.length} 字</span>
                            </div>
                            <Textarea
                                id="brief-synopsis"
                                value={formState.synopsis}
                                onChange={(event) => updateField("synopsis", event.target.value)}
                                className="min-h-[220px] resize-y"
                                placeholder="描述这一集的剧情脉络、冲突与转折。"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="brief-goal">本集目标（Goal）</Label>
                                <Input
                                    id="brief-goal"
                                    value={formState.goal}
                                    onChange={(event) => updateField("goal", event.target.value)}
                                    placeholder="本集需要达成的叙事目标"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="brief-hook">开篇钩子（Hook）</Label>
                                <Input
                                    id="brief-hook"
                                    value={formState.hook}
                                    onChange={(event) => updateField("hook", event.target.value)}
                                    placeholder="开场吸引点与悬念"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="brief-cliffhanger">结尾悬念（Cliffhanger）</Label>
                            <Textarea
                                id="brief-cliffhanger"
                                value={formState.cliffhanger}
                                onChange={(event) => updateField("cliffhanger", event.target.value)}
                                className="min-h-[120px] resize-y"
                                placeholder="结尾留出的悬念与下一集引导点"
                            />
                        </div>
                    </section>

                    <section className="col-span-5 px-6 py-5 overflow-y-auto space-y-5">
                        <div className="flex items-center justify-between gap-3">
                            <h3 className="text-sm font-semibold">AI 展开参数</h3>
                            {focusArea === "expand" && (
                                <span className="text-xs px-2 py-1 rounded bg-primary/10 text-primary">当前焦点</span>
                            )}
                        </div>

                        <div className="rounded-lg border bg-muted/20 p-3 text-xs text-muted-foreground space-y-1">
                            <div>上下文：{includeContext ? "已开启" : "已关闭"}</div>
                            <div>目标字数：{targetWordCount.trim() ? `${targetWordCount} 字` : "自动估算"}</div>
                            <div>补充要求：{customInstructions.trim() ? "已填写" : "未填写"}</div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="expand-target-word-count">目标字数（可选）</Label>
                            <Input
                                id="expand-target-word-count"
                                type="number"
                                min={200}
                                step={50}
                                value={targetWordCount}
                                onChange={(event) => setTargetWordCount(event.target.value)}
                                placeholder="留空则自动按时长估算"
                            />
                            <p className="text-xs text-muted-foreground">建议 800-1800 字，字数越高细节越丰富。</p>
                        </div>

                        <div className="rounded-md border p-3">
                            <label className="inline-flex items-center gap-2 text-sm font-medium">
                                <input
                                    type="checkbox"
                                    checked={includeContext}
                                    onChange={(event) => setIncludeContext(event.target.checked)}
                                />
                                包含上下文（剧情弧、章节、角色、地点、前情）
                            </label>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="expand-custom-instructions">补充要求（可选）</Label>
                            <Textarea
                                id="expand-custom-instructions"
                                value={customInstructions}
                                onChange={(event) => setCustomInstructions(event.target.value)}
                                rows={7}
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
                    </section>
                </div>

                <DialogFooter className="px-6 py-4 border-t">
                    <Button type="button" variant="outline" onClick={onClose} disabled={isSaving || isExpanding}>
                        取消
                    </Button>
                    <Button type="button" variant="outline" onClick={handleSave} disabled={isSaving || isExpanding}>
                        {isSaving ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                保存中...
                            </>
                        ) : (
                            "保存编辑"
                        )}
                    </Button>
                    <Button type="button" onClick={handleStartExpand} disabled={isSaving || isExpanding}>
                        {isExpanding ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                扩写中...
                            </>
                        ) : (
                            "开始扩写"
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

