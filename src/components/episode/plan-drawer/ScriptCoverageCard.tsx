"use client";

import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui";
import {
    AlertCircle,
    CheckCircle2,
    Sparkles,
    ArrowRight,
    Search,
    PlusCircle
} from "lucide-react";
import { cn } from "@/lib/infra/utils";

interface MissingBeat {
    id: string;
    scriptSegment: string;
    contextPrior: string;
    contextAfter: string;
    suggestedAction: string;
    suggestedInsertAfterPanelId?: string;
    confidence: number;
}

interface ScriptCoverageCardProps {
    episodeId: string;
    panels?: any[]; // Optional full panel list for context
    onInsertPanel: (action: string, insertAfterId?: string) => Promise<void>;
}

interface PanelContext {
    id: string;
    order: number;
    action: string;
    imageUrl?: string;
    sceneId?: string;
}

export function ScriptCoverageCard({
    episodeId,
    panels = [],
    onInsertPanel
}: ScriptCoverageCardProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [report, setReport] = useState<{
        missingBeats: MissingBeat[];
        completenessScore: number;
    } | null>(null);
    const [fixingBeatId, setFixingBeatId] = useState<string | null>(null);

    // Helper to find surrounding panels
    const getContextPanels = (insertAfterId?: string) => {
        if (!insertAfterId || !panels.length) return null;

        const sortedPanels = [...panels].sort((a, b) => a.order - b.order);
        const prevIndex = sortedPanels.findIndex(p => p.id === insertAfterId);

        if (prevIndex === -1) return null;

        const prevPanel = sortedPanels[prevIndex];
        const nextPanel = prevIndex < sortedPanels.length - 1 ? sortedPanels[prevIndex + 1] : null;

        return { prevPanel, nextPanel };
    };

    const handleAnalyze = async () => {
        setIsLoading(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/consistency/script-coverage`, {
                method: "POST"
            });
            if (res.ok) {
                const data = await res.json();
                setReport(data);
            }
        } catch (error) {
            console.error("Failed to analyze coverage:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleFix = async (beat: MissingBeat) => {
        if (!beat.suggestedInsertAfterPanelId) return;

        setFixingBeatId(beat.id);
        try {
            await onInsertPanel(beat.suggestedAction, beat.suggestedInsertAfterPanelId);
            // Remove the beat from the list after fixing
            setReport(prev => prev ? ({
                ...prev,
                missingBeats: prev.missingBeats.filter(b => b.id !== beat.id)
            }) : null);
        } catch (error) {
            console.error("Failed to insert panel:", error);
        } finally {
            setFixingBeatId(null);
        }
    };

    return (
        <div className="flex flex-col h-full bg-card text-card-foreground">
            {/* Header / Toolbar */}
            <div className="flex items-center justify-between pb-6 border-b border-border/50 mb-6">
                <div className="flex items-center gap-4">
                    <div className="flex flex-col">
                        <span className="text-sm font-medium text-muted-foreground">完整度评分</span>
                        <div className="flex items-baseline gap-2">
                            <span className={cn(
                                "text-3xl font-bold font-mono tracking-tight",
                                report && report.completenessScore > 0.9 ? "text-emerald-500" :
                                    report && report.completenessScore > 0.7 ? "text-amber-500" : "text-muted-foreground"
                            )}>
                                {report ? (report.completenessScore * 100).toFixed(0) : "--"}
                                <span className="text-sm text-muted-foreground font-normal ml-1">%</span>
                            </span>
                        </div>
                    </div>

                    <div className="h-8 w-px bg-border/60 mx-2" />

                    <div className="flex flex-col">
                        <span className="text-sm font-medium text-muted-foreground">检测遗漏</span>
                        <span className="text-xl font-bold">
                            {report ? report.missingBeats.length : "--"} <span className="text-xs font-normal text-muted-foreground">处</span>
                        </span>
                    </div>
                </div>

                <Button
                    variant={report ? "outline" : "default"}
                    onClick={handleAnalyze}
                    disabled={isLoading}
                    className="min-w-[120px]"
                >
                    {isLoading ? (
                        <>
                            <Sparkles className="mr-2 h-4 w-4 animate-spin" />
                            分析中...
                        </>
                    ) : (
                        report ? "重新检查" : "开始检查"
                    )}
                </Button>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 min-h-0">
                {!report && !isLoading && (
                    <div className="h-full flex flex-col items-center justify-center text-muted-foreground opacity-60">
                        <Search className="h-12 w-12 mb-4 text-muted-foreground/50" />
                        <p>点击上方按钮开始全剧本扫描</p>
                    </div>
                )}

                {report && report.missingBeats.length === 0 && (
                    <div className="h-full flex flex-col items-center justify-center text-emerald-600 bg-emerald-50/30 dark:bg-emerald-950/10 rounded-xl border border-dashed border-emerald-200/50">
                        <CheckCircle2 className="h-16 w-16 mb-4 opacity-80" />
                        <h3 className="text-xl font-medium">剧本内容已完全覆盖</h3>
                        <p className="text-muted-foreground mt-2">未发现明显的剧情断层</p>
                    </div>
                )}

                {report && report.missingBeats.length > 0 && (
                    <div className="space-y-4">
                        <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider pl-1">
                            检测到的遗漏 ({report.missingBeats.length})
                        </div>

                        <div className="grid gap-4">
                            {report.missingBeats.map((beat, index) => {
                                const context = getContextPanels(beat.suggestedInsertAfterPanelId);
                                const beatNumber = index + 1;

                                return (
                                    <div key={beat.id} className="group relative grid grid-cols-12 gap-0 border rounded-xl bg-card hover:shadow-md transition-all overflow-hidden">
                                        {/* Status Indicator Strip */}
                                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-500/50" />

                                        {/* Col 1: Script Context (3 cols) */}
                                        <div className="col-span-12 md:col-span-3 p-6 border-b md:border-b-0 md:border-r bg-muted/5 space-y-4">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-amber-100 text-amber-700 text-xs font-bold ring-1 ring-amber-200 shadow-sm">
                                                    {beatNumber}
                                                </span>
                                                <span className="text-sm font-semibold text-amber-600">遗漏剧情</span>
                                            </div>
                                            <div className="prose prose-sm dark:prose-invert">
                                                <blockquote className="text-base italic text-muted-foreground border-l-4 border-amber-200 pl-4 py-1 my-0 not-italic quotes-none">
                                                    &quot;{beat.scriptSegment}&quot;
                                                </blockquote>
                                            </div>
                                            <div className="text-sm text-muted-foreground flex flex-col gap-1 pt-2 border-t border-border/50 mt-auto">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                                                    <span className="font-medium text-amber-600/80 text-xs">相关上文:</span>
                                                </div>
                                                <span className="leading-relaxed opacity-90 text-xs">...{beat.contextPrior.slice(-150)}</span>
                                            </div>
                                        </div>

                                        {/* Col 2: Visual Gap (Timeline) (7 cols) */}
                                        <div className="col-span-12 md:col-span-7 p-4 bg-white dark:bg-zinc-950/50 flex flex-col justify-center">
                                            {context ? (
                                                <div className="flex items-center gap-6 h-full">
                                                    {/* Prev Panel */}
                                                    <div className="flex flex-col items-center gap-3 shrink-0">
                                                        <div className={cn(
                                                            "relative w-60 rounded-lg overflow-hidden bg-muted border shadow-sm group-hover:shadow-md transition-shadow",
                                                            context.prevPanel.imageUrl ? "aspect-video" : "h-80" // Significantly taller for text
                                                        )}>
                                                            {context.prevPanel.imageUrl ? (
                                                                <Image 
                                                                    src={context.prevPanel.imageUrl} 
                                                                    alt={`Panel ${context.prevPanel.order}`}
                                                                    fill
                                                                    className="object-cover"
                                                                />
                                                            ) : (
                                                                <div className="w-full h-full flex flex-col items-start justify-start text-sm leading-relaxed text-muted-foreground p-4 text-left bg-slate-100 dark:bg-slate-900 overflow-y-auto">
                                                                    {context.prevPanel.action || "暂无画面"}
                                                                </div>
                                                            )}
                                                            <div className="absolute bottom-1 right-1 px-2 py-0.5 bg-black/70 text-white text-xs font-mono rounded">
                                                                #{context.prevPanel.order}
                                                            </div>
                                                        </div>
                                                        <span className="text-sm font-medium text-muted-foreground">前一镜</span>
                                                    </div>

                                                    {/* The Gap Visualization */}
                                                    <div className="flex-1 flex flex-col items-center justify-center px-2 relative min-w-[80px]">
                                                        {/* Line */}
                                                        <div className="h-0.5 w-full bg-amber-200 dark:bg-amber-900/50 absolute top-1/2 -translate-y-1/2 left-0 right-0" />

                                                        {/* Plus Icon Floating */}
                                                        <div className="relative z-10 w-8 h-8 rounded-full bg-amber-50 border-2 border-amber-300 text-amber-600 flex items-center justify-center shadow-sm">
                                                            <PlusCircle className="h-5 w-5" />
                                                        </div>
                                                        <div className="mt-6 text-[10px] font-medium text-amber-500 uppercase tracking-widest bg-background px-2 relative z-10">
                                                            剧情断层
                                                        </div>
                                                    </div>

                                                    {/* The Recommendation (Larger Box) */}
                                                    <div className="flex flex-col items-center gap-2 shrink-0 flex-1 min-w-[180px] max-w-[280px]">
                                                        <div className="w-full min-h-[90px] p-3 rounded-lg border-2 border-emerald-100 bg-emerald-50/50 dark:bg-emerald-950/10 dark:border-emerald-900/30 text-sm leading-relaxed text-emerald-900 dark:text-emerald-100 shadow-sm flex items-center">
                                                            {beat.suggestedAction}
                                                        </div>
                                                        <span className="text-xs font-medium text-emerald-600 flex items-center gap-1">
                                                            <Sparkles className="h-3 w-3" />
                                                            建议画面
                                                        </span>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="flex items-center justify-center h-full text-muted-foreground bg-muted/10 rounded-lg border border-dashed">
                                                    Unable to locate context in timeline
                                                </div>
                                            )}
                                        </div>

                                        {/* Col 3: Action (2 cols) */}
                                        <div className="col-span-12 md:col-span-2 p-4 flex flex-col justify-center items-center bg-muted/5 border-l gap-3">
                                            <Button
                                                className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition-all hover:scale-105"
                                                disabled={fixingBeatId === beat.id || !beat.suggestedInsertAfterPanelId}
                                                onClick={() => handleFix(beat)}
                                            >
                                                {fixingBeatId === beat.id ? (
                                                    <Sparkles className="h-4 w-4 animate-spin mr-2" />
                                                ) : (
                                                    <PlusCircle className="h-4 w-4 mr-2" />
                                                )}
                                                {fixingBeatId === beat.id ? "插入中..." : "插入分镜"}
                                            </Button>

                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="w-full text-muted-foreground hover:text-foreground"
                                            >
                                                忽略
                                            </Button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
