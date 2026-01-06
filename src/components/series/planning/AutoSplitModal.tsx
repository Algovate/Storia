"use client";

import { useState, useEffect } from "react";
import { Loader2, Wand2, Settings2, ChevronRight, X, Sparkles } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    Button,
    Label,
    Textarea,
} from "@/components/ui";
import { useToast } from "@/components/ui";
import type { AutoSplitRequest, EpisodeBrief } from "@/types/planning";

interface AutoSplitModalProps {
    seriesId: string;
    open: boolean;
    onClose: () => void;
    onBriefsGenerated: (briefs: EpisodeBrief[]) => void;
    initialText?: string;
}

type SplitStrategy = "plot_points" | "even" | "hybrid";

const STRATEGY_OPTIONS: Array<{
    value: SplitStrategy;
    label: string;
    description: string;
    icon: string;
}> = [
        {
            value: "hybrid",
            label: "智能混合",
            description: "综合剧情节点和篇幅平衡，推荐使用",
            icon: "✨",
        },
        {
            value: "plot_points",
            label: "剧情节点",
            description: "在转折点和高潮处拆分",
            icon: "📍",
        },
        {
            value: "even",
            label: "均匀分配",
            description: "平均分配内容到各集",
            icon: "📏",
        },
    ];

interface PreviewBrief {
    episodeNumber: number;
    synopsis: string;
}

export function AutoSplitModal({
    seriesId,
    open,
    onClose,
    onBriefsGenerated,
    initialText = "",
}: AutoSplitModalProps) {
    const toast = useToast();

    // Step state
    const [step, setStep] = useState<"config" | "preview">("config");

    // Config state
    const [rawText, setRawText] = useState(initialText);
    const [targetEpisodes, setTargetEpisodes] = useState<number | undefined>();
    const [targetDuration, setTargetDuration] = useState<number | undefined>();
    const [splitStrategy, setSplitStrategy] = useState<SplitStrategy>("hybrid");

    // Loading & Results
    const [isLoading, setIsLoading] = useState(false);
    const [previewBriefs, setPreviewBriefs] = useState<PreviewBrief[]>([]);
    const [isConfirming, setIsConfirming] = useState(false);

    // Sync rawText with initialText when modal opens
    useEffect(() => {
        if (open) {
            setRawText(initialText);
        }
    }, [open, initialText]);

    // Reset when modal opens
    const handleOpenChange = (newOpen: boolean) => {
        if (!newOpen) {
            onClose();
            // Reset state after close animation
            setTimeout(() => {
                setStep("config");
                setPreviewBriefs([]);
            }, 200);
        }
    };

    const handleGenerate = async () => {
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

            // Show preview
            setPreviewBriefs(
                data.briefs.map((b: EpisodeBrief) => ({
                    episodeNumber: b.episodeNumber,
                    synopsis: b.synopsis,
                }))
            );
            setStep("preview");
            toast.success(`已生成 ${data.briefs.length} 个分集规划预览`);

            // Store full briefs for confirmation
            (window as any).__tempAutoSplitBriefs = data.briefs;
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "分集生成失败");
        } finally {
            setIsLoading(false);
        }
    };

    const handleConfirm = async () => {
        setIsConfirming(true);
        try {
            const briefs = (window as any).__tempAutoSplitBriefs as EpisodeBrief[];
            if (briefs) {
                onBriefsGenerated(briefs);
                delete (window as any).__tempAutoSplitBriefs;
            }
            handleOpenChange(false);
        } finally {
            setIsConfirming(false);
        }
    };

    const handleBack = () => {
        setStep("config");
        setPreviewBriefs([]);
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange} className="max-w-3xl">
            <DialogContent className="max-h-[85vh] overflow-hidden flex flex-col">
                <DialogHeader className="flex flex-row items-start justify-between shrink-0">
                    <div>
                        <DialogTitle className="flex items-center gap-2">
                            <Wand2 className="h-5 w-5 text-purple-500" />
                            AI 智能分集
                        </DialogTitle>
                        <p className="text-sm text-muted-foreground mt-1">
                            {step === "config"
                                ? "输入完整故事或详细大纲，AI 将分析并生成分集规划"
                                : "预览生成的分集规划，确认后将创建"}
                        </p>
                    </div>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 -mt-2 -mr-2"
                        onClick={() => handleOpenChange(false)}
                    >
                        <X className="h-4 w-4" />
                    </Button>
                </DialogHeader>

                {/* Step Indicator */}
                <div className="flex items-center gap-2 py-3 border-b shrink-0">
                    <div
                        className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs ${step === "config"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                            }`}
                    >
                        <span className="w-4 h-4 rounded-full bg-current/20 flex items-center justify-center text-[10px]">
                            1
                        </span>
                        配置参数
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    <div
                        className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs ${step === "preview"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                            }`}
                    >
                        <span className="w-4 h-4 rounded-full bg-current/20 flex items-center justify-center text-[10px]">
                            2
                        </span>
                        预览确认
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto py-4 space-y-6 custom-scrollbar">
                    {step === "config" ? (
                        <>
                            {/* Story Input */}
                            <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                    <Label>故事内容 / 大纲</Label>
                                    <span className="text-xs text-muted-foreground">
                                        {rawText.length} 字
                                        {rawText.length < 100 && (
                                            <span className="text-amber-500 ml-1">
                                                (需要至少 100 字)
                                            </span>
                                        )}
                                    </span>
                                </div>
                                <Textarea
                                    placeholder="粘贴您的长故事或详细大纲（至少100字）...&#10;&#10;提示：内容越详细，AI 分集效果越好。建议包含完整的故事起承转合。"
                                    value={rawText}
                                    onChange={(e) => setRawText(e.target.value)}
                                    className="min-h-[200px] resize-y font-mono text-sm"
                                />
                            </div>

                            {/* Strategy Selection */}
                            <div className="space-y-3">
                                <Label className="flex items-center gap-1">
                                    <Settings2 className="h-3.5 w-3.5" />
                                    拆分策略
                                </Label>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    {STRATEGY_OPTIONS.map((opt) => (
                                        <button
                                            key={opt.value}
                                            onClick={() => setSplitStrategy(opt.value)}
                                            className={`p-3 rounded-lg border text-left transition-all ${splitStrategy === opt.value
                                                ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                                                : "border-border hover:border-primary/50"
                                                }`}
                                        >
                                            <div className="flex items-center gap-2 mb-1">
                                                <span>{opt.icon}</span>
                                                <span className="font-medium text-sm">
                                                    {opt.label}
                                                </span>
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                {opt.description}
                                            </p>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Optional Parameters */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label className="text-sm">目标集数（可选）</Label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={50}
                                        placeholder="自动计算"
                                        value={targetEpisodes || ""}
                                        onChange={(e) =>
                                            setTargetEpisodes(
                                                e.target.value
                                                    ? parseInt(e.target.value)
                                                    : undefined
                                            )
                                        }
                                        className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label className="text-sm">单集时长（分钟，可选）</Label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={60}
                                        placeholder="自动计算"
                                        value={targetDuration || ""}
                                        onChange={(e) =>
                                            setTargetDuration(
                                                e.target.value
                                                    ? parseInt(e.target.value)
                                                    : undefined
                                            )
                                        }
                                        className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                                    />
                                </div>
                            </div>
                        </>
                    ) : (
                        /* Preview Step */
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <h4 className="font-medium flex items-center gap-2">
                                    <Sparkles className="h-4 w-4 text-purple-500" />
                                    生成结果预览
                                </h4>
                                <span className="text-sm text-muted-foreground">
                                    共 {previewBriefs.length} 集
                                </span>
                            </div>

                            <div className="space-y-3 max-h-[400px] overflow-y-auto custom-scrollbar pr-2">
                                {previewBriefs.map((brief) => (
                                    <div
                                        key={brief.episodeNumber}
                                        className="p-4 rounded-lg border bg-card hover:border-primary/50 transition-colors"
                                    >
                                        <div className="flex items-start gap-3">
                                            <span className="text-sm font-mono text-muted-foreground shrink-0 mt-0.5">
                                                E{brief.episodeNumber}
                                            </span>
                                            <p className="text-sm leading-relaxed">
                                                {brief.synopsis}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <p className="text-xs text-muted-foreground text-center pt-2">
                                确认后将创建这些分集规划，您可以随后进行编辑
                            </p>
                        </div>
                    )}
                </div>

                <DialogFooter className="border-t pt-4 shrink-0">
                    {step === "config" ? (
                        <>
                            <Button
                                variant="outline"
                                onClick={() => handleOpenChange(false)}
                                disabled={isLoading}
                            >
                                取消
                            </Button>
                            <Button
                                onClick={handleGenerate}
                                disabled={isLoading || rawText.length < 100}
                                className="bg-purple-600 hover:bg-purple-700"
                            >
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
                        </>
                    ) : (
                        <>
                            <Button variant="outline" onClick={handleBack} disabled={isConfirming}>
                                返回修改
                            </Button>
                            <Button onClick={handleConfirm} disabled={isConfirming}>
                                {isConfirming ? (
                                    <>
                                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                        创建中...
                                    </>
                                ) : (
                                    <>确认创建 ({previewBriefs.length} 集)</>
                                )}
                            </Button>
                        </>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
