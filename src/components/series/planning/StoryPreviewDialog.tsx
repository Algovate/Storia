/**
 * Story Preview Dialog - Shows AI-generated story with options to save or discard
 */
"use client";

import { useState } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Loader2, Copy, Check, FileText, Clock } from "lucide-react";
import { useToast } from "@/components/ui";
import type { ArcSourceType, ChapterSelectionStrategy, StoryNarrativeAnalysis, StoryExpansionResultPayload } from "@/types/storyExpansion";

interface StoryPreviewDialogProps {
    isOpen: boolean;
    onClose: () => void;
    briefTitle?: string;
    episodeNumber: number;
    story?: StoryExpansionResultPayload;
    isLoading?: boolean;
    onAccept?: (rawText: string, analysis?: StoryNarrativeAnalysis) => void;
    onRegenerate?: () => void;
}

export function StoryPreviewDialog({
    isOpen,
    onClose,
    briefTitle,
    episodeNumber,
    story,
    isLoading = false,
    onAccept,
    onRegenerate,
}: StoryPreviewDialogProps) {
    const toast = useToast();
    const [copied, setCopied] = useState(false);

    const chapterStrategyLabel: Record<ChapterSelectionStrategy, string> = {
        none: "未使用章节上下文",
        brief_source_chapters: "分集绑定章节",
        matched_arc_chapters: "剧情弧章节",
        neighbor_brief_chapters: "邻近分集章节回退",
        episode_number_nearest_chapters: "按集数邻近章节回退",
    };

    const arcSourceLabel: Record<ArcSourceType, string> = {
        brief_arc_id: "分集绑定剧情弧",
        source_chapter_overlap: "章节重叠推断",
        neighbor_brief: "邻近分集回退",
        none: "未使用剧情弧",
    };

    const handleCopy = async () => {
        if (!story?.rawText) return;

        try {
            await navigator.clipboard.writeText(story.rawText);
            setCopied(true);
            toast.success("已复制到剪贴板");
            setTimeout(() => setCopied(false), 2000);
        } catch (error) {
            toast.error("复制失败");
        }
    };

    const handleAccept = () => {
        if (story?.rawText && onAccept) {
            onAccept(story.rawText, story.analysis);
        }
    };

    const formatDuration = (seconds: number) => {
        const minutes = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${minutes}分${secs}秒`;
    };

    return (
        <Dialog
            open={isOpen}
            onOpenChange={onClose}
            className="max-w-7xl h-[90vh]"
        >
            <DialogContent className="w-full h-full flex flex-col p-0 gap-0 overflow-hidden bg-background/95 backdrop-blur-xl">
                {/* Header */}
                <div className="px-6 py-4 border-b flex items-center justify-between bg-muted/20">
                    <div className="flex flex-col gap-1">
                        <DialogTitle className="flex items-center gap-2 text-xl font-semibold">
                            AI 生成剧本
                            <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium">
                                第 {episodeNumber} 集
                            </span>
                        </DialogTitle>
                        <DialogDescription className="flex items-center gap-2">
                            {briefTitle || "未命名剧集"}
                        </DialogDescription>
                    </div>

                    {story && !isLoading && (
                        <div className="flex items-center gap-6 text-sm text-muted-foreground bg-background/50 px-4 py-2 rounded-full border">
                            <div className="flex items-center gap-2">
                                <FileText className="h-4 w-4" />
                                <span className="font-medium text-foreground">{story.wordCount}</span> 字
                            </div>
                            <div className="w-px h-4 bg-border" />
                            <div className="flex items-center gap-2">
                                <Clock className="h-4 w-4" />
                                约 <span className="font-medium text-foreground">{formatDuration(story.estimatedDuration)}</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-hidden relative flex flex-row">
                    {/* Main Script Scroll Area */}
                    <div className="flex-1 overflow-y-auto min-h-full relative bg-muted/5">
                        {isLoading ? (
                            <div className="absolute inset-0 flex flex-col items-center justify-center space-y-6 bg-background/50 backdrop-blur-sm z-10">
                                <div className="relative">
                                    <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping" />
                                    <div className="relative bg-background rounded-full p-4 shadow-lg border">
                                        <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                    </div>
                                </div>
                                <div className="text-center space-y-2">
                                    <h3 className="text-lg font-medium">AI 编剧中...</h3>
                                    <p className="text-sm text-muted-foreground max-w-xs">
                                        正在基于大纲和角色设定构建场景、对话与动作
                                    </p>
                                </div>
                            </div>
                        ) : story ? (
                            <div className="h-full">
                                <div className="max-w-4xl mx-auto py-12 px-12 min-h-full bg-background shadow-sm border-x border-border/40">
                                    <div className="prose dark:prose-invert max-w-none">
                                        {/* Script Content */}
                                        <div className="whitespace-pre-wrap font-serif leading-relaxed text-foreground/90 tracking-wide selection:bg-primary/20 text-[15px]">
                                            {story.rawText}
                                        </div>
                                    </div>
                                </div>

                                {/* Floating Action Bar */}
                                <div className="absolute top-4 right-8 flex flex-col gap-2">
                                    <Button
                                        variant="outline"
                                        size="icon"
                                        className="h-9 w-9 bg-background/80 backdrop-blur hover:bg-background shadow-sm"
                                        onClick={handleCopy}
                                        title="复制全文"
                                    >
                                        {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center h-full text-muted-foreground p-8">
                                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                                    <FileText className="h-8 w-8 text-muted-foreground/50" />
                                </div>
                                <p>暂无生成内容</p>
                            </div>
                        )}
                    </div>

                    {/* Analysis/Context Sidebar */}
                    {(story?.analysis || story?.usedContext) && !isLoading && (
                        <div className="w-[320px] border-l bg-background/50 overflow-y-auto p-6 space-y-8 hidden xl:block shadow-inner">
                            {story.analysis && (
                                <>
                                    <div>
                                        <h4 className="flex items-center gap-2 text-sm font-bold text-primary mb-3">
                                            <span className="w-1 h-4 bg-primary rounded-full" />
                                            开场钩子 (Hook)
                                        </h4>
                                        <div className="p-3 bg-background rounded-lg border text-sm text-muted-foreground leading-relaxed shadow-sm">
                                            {story.analysis.hook}
                                        </div>
                                    </div>

                                    <div>
                                        <h4 className="flex items-center gap-2 text-sm font-bold text-primary mb-3">
                                            <span className="w-1 h-4 bg-primary rounded-full" />
                                            爽点 / 高潮 (Highlights)
                                        </h4>
                                        <div className="space-y-3">
                                            {story.analysis.highPoints.map((point, i) => (
                                                <div key={i} className="p-3 bg-background rounded-lg border text-sm text-muted-foreground leading-relaxed shadow-sm flex gap-3">
                                                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 flex items-center justify-center text-xs font-bold pt-[1px]">{i + 1}</span>
                                                    <span>{point}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div>
                                        <h4 className="flex items-center gap-2 text-sm font-bold text-primary mb-3">
                                            <span className="w-1 h-4 bg-primary rounded-full" />
                                            结尾悬念 (Cliffhanger)
                                        </h4>
                                        <div className="p-3 bg-background rounded-lg border text-sm text-muted-foreground leading-relaxed shadow-sm">
                                            {story.analysis.cliffhanger}
                                        </div>
                                    </div>
                                </>
                            )}

                            {story.usedContext && (
                                <div>
                                    <h4 className="flex items-center gap-2 text-sm font-bold text-primary mb-3">
                                        <span className="w-1 h-4 bg-primary rounded-full" />
                                        扩写上下文
                                    </h4>
                                    <div className="space-y-3">
                                        <div className="p-3 bg-background rounded-lg border text-sm text-muted-foreground leading-relaxed shadow-sm">
                                            <div className="font-medium text-foreground mb-1">剧情弧</div>
                                            <div>
                                                {story.usedContext.arc
                                                    ? `${story.usedContext.arc.name}（${arcSourceLabel[story.usedContext.arc.source]}）`
                                                    : "未匹配到剧情弧"}
                                            </div>
                                        </div>

                                        <div className="p-3 bg-background rounded-lg border text-sm text-muted-foreground leading-relaxed shadow-sm">
                                            <div className="font-medium text-foreground mb-1">章节策略</div>
                                            <div>{chapterStrategyLabel[story.usedContext.chapterSelectionStrategy]}</div>
                                        </div>

                                        {story.usedContext.chapters.length > 0 && (
                                            <div className="p-3 bg-background rounded-lg border text-sm text-muted-foreground leading-relaxed shadow-sm">
                                                <div className="font-medium text-foreground mb-2">参考章节</div>
                                                <div className="space-y-2">
                                                    {story.usedContext.chapters.map((chapter) => (
                                                        <div key={chapter.id} className="border rounded px-2 py-2 bg-muted/20">
                                                            <div className="font-medium text-foreground">{chapter.title}</div>
                                                            <div className="text-xs mt-1">{chapter.summary}</div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        <div className="p-3 bg-background rounded-lg border text-sm text-muted-foreground leading-relaxed shadow-sm">
                                            <div className="font-medium text-foreground mb-1">上下文资源</div>
                                            <div>角色 {story.usedContext.characters.length} · 地点 {story.usedContext.locations.length} · 道具 {story.usedContext.items.length}</div>
                                            {story.usedContext.customInstructionsApplied && (
                                                <div className="mt-1 text-xs text-primary">已应用补充要求</div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t bg-background flex justify-between items-center">
                    <div className="flex items-center gap-2">
                        {onRegenerate && (
                            <Button
                                variant="ghost"
                                onClick={onRegenerate}
                                disabled={isLoading}
                                className="text-muted-foreground hover:text-foreground"
                            >
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="mr-2"
                                >
                                    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                                    <path d="M3 3v5h5" />
                                    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                                    <path d="M16 16h5v5" />
                                </svg>
                                不满意？重新生成
                            </Button>
                        )}
                    </div>
                    <div className="flex gap-3">
                        <Button
                            variant="outline"
                            onClick={onClose}
                            disabled={isLoading}
                            className="w-24"
                        >
                            取消
                        </Button>
                        {story && onAccept && (
                            <Button
                                onClick={handleAccept}
                                disabled={isLoading}
                                className="w-32 shadow-md hover:shadow-lg transition-all"
                            >
                                采用此剧本
                            </Button>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
