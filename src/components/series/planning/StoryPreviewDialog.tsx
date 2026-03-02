/**
 * Story Preview Dialog - Shows AI-generated story with options to save or discard
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Copy, Check, FileText, PanelRightClose, PanelRightOpen } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger, Button, Dialog, DialogContent, DialogDescription, DialogTitle, useToast } from "@/components/ui";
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
type InsightSectionKey = "analysis" | "context";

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

function formatDuration(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}分${secs}秒`;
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
    const { success, error } = useToast();
    const [copied, setCopied] = useState(false);
    const [isProMode, setIsProMode] = useState(true);
    const [isInsightsPanelOpen, setIsInsightsPanelOpen] = useState(true);
    const [expandedSections, setExpandedSections] = useState<InsightSectionKey[]>([]);
    const hasInsights = Boolean(story?.analysis || story?.usedContext);
    const availableSections = useMemo<InsightSectionKey[]>(() => {
        const sections: InsightSectionKey[] = [];
        if (story?.analysis) sections.push("analysis");
        if (story?.usedContext) sections.push("context");
        return sections;
    }, [story?.analysis, story?.usedContext]);

    useEffect(() => {
        if (!hasInsights) {
            setIsInsightsPanelOpen(false);
            return;
        }
        setIsInsightsPanelOpen(true);
    }, [hasInsights, story?.rawText]);

    useEffect(() => {
        if (!availableSections.length) {
            setExpandedSections([]);
            return;
        }

        if (isProMode) {
            setExpandedSections(availableSections);
            return;
        }

        setExpandedSections([availableSections[0]]);
    }, [availableSections, isProMode, story?.rawText]);

    const metrics = useMemo(() => {
        if (!story) return [];
        const baseMetrics: Array<{ label: string; value: string }> = [
            { label: "字数", value: `${story.wordCount} 字` },
            { label: "预计时长", value: `约 ${formatDuration(story.estimatedDuration)}` },
        ];
        if (!isProMode) return baseMetrics;

        return [
            ...baseMetrics,
            story.analysis ? { label: "高潮点", value: `${story.analysis.highPoints.length} 个` } : null,
            story.usedContext
                ? {
                    label: "参考上下文",
                    value: `${story.usedContext.characters.length + story.usedContext.locations.length + story.usedContext.items.length} 条`,
                }
                : null,
        ].filter(Boolean) as Array<{ label: string; value: string }>;
    }, [isProMode, story]);

    const handleCopy = async () => {
        if (!story?.rawText) return;
        try {
            await navigator.clipboard.writeText(story.rawText);
            setCopied(true);
            success("已复制到剪贴板");
            setTimeout(() => setCopied(false), 2000);
        } catch {
            error("复制失败");
        }
    };

    const handleAccept = () => {
        if (story?.rawText && onAccept) {
            onAccept(story.rawText, story.analysis);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose} className="max-w-[96vw] h-[92vh]">
            <DialogContent className="w-full h-full flex flex-col p-0 gap-0 overflow-hidden bg-background/95 backdrop-blur-xl">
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

                    <div className="flex items-center gap-2">
                        {story && !isLoading && (
                            <div className="hidden lg:flex items-center gap-2">
                                {metrics.map((metric) => (
                                    <div key={metric.label} className="rounded-md border bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
                                        <span className="mr-2">{metric.label}</span>
                                        <span className="font-semibold text-foreground">{metric.value}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                        {hasInsights && !isLoading && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="gap-2"
                                onClick={() => setIsInsightsPanelOpen((prev) => !prev)}
                            >
                                {isInsightsPanelOpen ? (
                                    <>
                                        <PanelRightClose className="h-4 w-4" />
                                        收起分析面板
                                    </>
                                ) : (
                                    <>
                                        <PanelRightOpen className="h-4 w-4" />
                                        展开分析面板
                                    </>
                                )}
                            </Button>
                        )}
                        <Button
                            type="button"
                            variant={isProMode ? "default" : "outline"}
                            size="sm"
                            onClick={() => setIsProMode((prev) => !prev)}
                        >
                            专业模式：{isProMode ? "开" : "关"}
                        </Button>
                    </div>
                </div>

                <div className="flex-1 overflow-hidden relative">
                    <div
                        className={[
                            "h-full grid",
                            hasInsights && isInsightsPanelOpen ? "grid-cols-[minmax(0,1fr)_360px]" : "grid-cols-1",
                        ].join(" ")}
                    >
                        <div className="overflow-y-auto min-h-full relative bg-muted/5">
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
                                    <div className="max-w-5xl mx-auto py-8 px-8 min-h-full bg-background shadow-sm border-x border-border/40">
                                        <div className="prose dark:prose-invert max-w-none">
                                            <div className="whitespace-pre-wrap font-serif leading-relaxed text-foreground/90 tracking-wide selection:bg-primary/20 text-[15px]">
                                                {story.rawText}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="absolute top-4 right-8 flex flex-col gap-2">
                                        <Button
                                            type="button"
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

                        {hasInsights && isInsightsPanelOpen && !isLoading && (
                            <div className="border-l bg-background/70 overflow-y-auto p-4 space-y-3 shadow-inner">
                                <div className="flex items-center justify-between gap-2 rounded-md border bg-background px-2.5 py-2">
                                    <div className="text-xs text-muted-foreground">
                                        {isProMode ? "专业查看：高密度信息" : "标准查看：聚焦关键信息"}
                                    </div>
                                    {availableSections.length > 1 && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="h-7 px-2 text-xs"
                                            onClick={() =>
                                                setExpandedSections((prev) =>
                                                    prev.length === availableSections.length ? [] : availableSections
                                                )
                                            }
                                        >
                                            {expandedSections.length === availableSections.length ? "全部收起" : "全部展开"}
                                        </Button>
                                    )}
                                </div>

                                <Accordion
                                    type="multiple"
                                    value={expandedSections}
                                    onValueChange={(value) => setExpandedSections(value as InsightSectionKey[])}
                                    className="w-full"
                                >
                                    {story?.analysis && (
                                        <AccordionItem value="analysis">
                                            <AccordionTrigger className="text-sm font-semibold py-2">
                                                叙事分析
                                            </AccordionTrigger>
                                            <AccordionContent className="space-y-3">
                                                <div className="rounded-md border bg-background p-3">
                                                    <div className="text-xs text-muted-foreground mb-1">开场钩子</div>
                                                    <div className="text-sm leading-relaxed text-foreground/90">{story.analysis.hook}</div>
                                                </div>
                                                <div className="rounded-md border bg-background p-3">
                                                    <div className="text-xs text-muted-foreground mb-2">高潮点</div>
                                                    <div className="space-y-2">
                                                        {story.analysis.highPoints.map((point, index) => (
                                                            <div key={index} className="rounded bg-muted/30 px-2.5 py-2 text-sm">
                                                                <span className="mr-1.5 text-primary font-medium">#{index + 1}</span>
                                                                {point}
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                                <div className="rounded-md border bg-background p-3">
                                                    <div className="text-xs text-muted-foreground mb-1">结尾悬念</div>
                                                    <div className="text-sm leading-relaxed text-foreground/90">
                                                        {story.analysis.cliffhanger}
                                                    </div>
                                                </div>
                                            </AccordionContent>
                                        </AccordionItem>
                                    )}

                                    {story?.usedContext && (
                                        <AccordionItem value="context">
                                            <AccordionTrigger className="text-sm font-semibold py-2">
                                                扩写上下文
                                            </AccordionTrigger>
                                            <AccordionContent className="space-y-3">
                                                <div className="grid grid-cols-2 gap-2">
                                                    <div className="rounded-md border bg-background p-2.5">
                                                        <div className="text-[11px] text-muted-foreground">章节策略</div>
                                                        <div className="text-xs mt-1 leading-relaxed">
                                                            {chapterStrategyLabel[story.usedContext.chapterSelectionStrategy]}
                                                        </div>
                                                    </div>
                                                    <div className="rounded-md border bg-background p-2.5">
                                                        <div className="text-[11px] text-muted-foreground">自定义要求</div>
                                                        <div className="text-xs mt-1">
                                                            {story.usedContext.customInstructionsApplied ? "已应用" : "未应用"}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="rounded-md border bg-background p-3">
                                                    <div className="text-xs text-muted-foreground mb-1">剧情弧来源</div>
                                                    <div className="text-sm leading-relaxed">
                                                        {story.usedContext.arc
                                                            ? `${story.usedContext.arc.name}（${arcSourceLabel[story.usedContext.arc.source]}）`
                                                            : "未匹配到剧情弧"}
                                                    </div>
                                                </div>

                                                {story.usedContext.chapters.length > 0 && (
                                                    <div className="rounded-md border bg-background p-3">
                                                        <div className="text-xs text-muted-foreground mb-2">参考章节</div>
                                                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                                                            {story.usedContext.chapters.map((chapter) => (
                                                                <div key={chapter.id} className="rounded bg-muted/30 px-2.5 py-2">
                                                                    <div className="text-sm font-medium text-foreground">{chapter.title}</div>
                                                                    <div className="text-xs text-muted-foreground mt-1 line-clamp-3">
                                                                        {chapter.summary}
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                <div className="rounded-md border bg-background p-3">
                                                    <div className="text-xs text-muted-foreground mb-2">上下文资源</div>
                                                    <div className="grid grid-cols-3 gap-2 text-center">
                                                        <div className="rounded bg-muted/30 px-2 py-1.5">
                                                            <div className="text-[11px] text-muted-foreground">角色</div>
                                                            <div className="text-sm font-semibold">{story.usedContext.characters.length}</div>
                                                        </div>
                                                        <div className="rounded bg-muted/30 px-2 py-1.5">
                                                            <div className="text-[11px] text-muted-foreground">地点</div>
                                                            <div className="text-sm font-semibold">{story.usedContext.locations.length}</div>
                                                        </div>
                                                        <div className="rounded bg-muted/30 px-2 py-1.5">
                                                            <div className="text-[11px] text-muted-foreground">道具</div>
                                                            <div className="text-sm font-semibold">{story.usedContext.items.length}</div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </AccordionContent>
                                        </AccordionItem>
                                    )}
                                </Accordion>
                            </div>
                        )}
                    </div>
                </div>

                <div className="px-6 py-4 border-t bg-background flex justify-between items-center">
                    <div className="flex items-center gap-2">
                        {onRegenerate && (
                            <Button
                                type="button"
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
                        <Button type="button" variant="outline" onClick={onClose} disabled={isLoading} className="w-24">
                            取消
                        </Button>
                        {story && onAccept && (
                            <Button
                                type="button"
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
