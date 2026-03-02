"use client";

import { StoryArc } from "@/lib/ai/story/types";
import { Button } from "@/components/ui/Button";
import { Loader2, Map, Play } from "lucide-react";

interface OutlineArcColumnProps {
    arcs: StoryArc[];
    onPlanArcs?: () => void;
    isPlanning?: boolean;
}

export function OutlineArcColumn({ arcs, onPlanArcs, isPlanning = false }: OutlineArcColumnProps) {
    return (
        <div className="col-span-6 flex flex-col gap-4 overflow-hidden h-full">
            <div className="border rounded-xl bg-card shadow-sm flex flex-col h-full overflow-hidden transition-all hover:shadow-lg">
                <div className="p-3 border-b bg-muted/30 backdrop-blur-sm flex items-center justify-between sticky top-0 z-10">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                        <Map className="w-3.5 h-3.5" />
                        剧情篇章 (Story Arcs)
                    </h3>
                    <div className="flex items-center gap-3">
                        <div className="text-xs font-medium text-muted-foreground">
                            共 {arcs.length} 个篇章
                        </div>
                        <Button
                            variant="default"
                            size="sm"
                            onClick={onPlanArcs}
                            disabled={isPlanning}
                            className="h-7 text-xs shadow-sm shadow-primary/20"
                        >
                            {isPlanning ? (
                                <Loader2 className="w-3 h-3 mr-1.5 animate-spin" />
                            ) : (
                                <Play className="w-3 h-3 mr-1.5 fill-current" />
                            )}
                            {isPlanning ? "AI 规划中..." : arcs.length > 0 ? "AI 重新规划" : "AI 自动规划"}
                        </Button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar p-5 bg-muted/5">
                    {arcs.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-6">
                            <div className="w-24 h-24 rounded-full bg-primary/5 flex items-center justify-center mb-4 ring-8 ring-primary/5 animate-pulse">
                                <Map className="w-10 h-10 text-primary/40" />
                            </div>
                            <div className="space-y-2 max-w-md">
                                <h4 className="text-lg font-semibold tracking-tight">尚未规划剧情篇章</h4>
                                <p className="text-muted-foreground text-sm leading-relaxed">
                                    AI 可以根据您的世界观设定和角色阵容，自动构建完整的剧情结构。点击上方的“自动规划”按钮即可开始。
                                </p>
                            </div>
                            <Button onClick={onPlanArcs} size="lg" disabled={isPlanning} className="shadow-lg shadow-primary/20">
                                {isPlanning ? (
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                ) : (
                                    <Play className="w-4 h-4 mr-2 fill-current" />
                                )}
                                {isPlanning ? "AI 规划中..." : "AI 自动规划"}
                            </Button>
                        </div>
                    ) : (
                        <div className="space-y-5">
                            {arcs.map((arc, index) => (
                                <div key={arc.id || index} className="group bg-card border rounded-xl overflow-hidden shadow-sm transition-all hover:shadow-md hover:border-primary/30">
                                    <div className="bg-muted/30 p-4 border-b flex justify-between items-center group-hover:bg-muted/50 transition-colors">
                                        <div className="font-semibold flex items-center gap-3">
                                            <span className="bg-primary text-primary-foreground px-2.5 py-0.5 rounded text-[10px] font-bold tracking-wider shadow-sm">ARC {index + 1}</span>
                                            <span className="text-base tracking-tight">{arc.name}</span>
                                        </div>
                                        <div className="text-xs font-medium text-muted-foreground bg-background px-2 py-1 rounded border">
                                            预计 {arc.suggestedEpisodes} 集
                                        </div>
                                    </div>
                                    <div className="p-5">
                                        <p className="text-sm text-foreground/80 leading-relaxed mb-4 group-hover:text-foreground transition-colors">
                                            {arc.description}
                                        </p>
                                        <div className="flex items-center justify-between text-xs text-muted-foreground pt-3 border-t border-dashed">
                                            <span className="flex items-center gap-1.5">
                                                <span className="w-1.5 h-1.5 rounded-full bg-primary/40"></span>
                                                通过 {arc.chapterIds?.length || 0} 个章节展开
                                            </span>
                                            <span className="font-mono opacity-50 text-[10px]">ID: {arc.id?.slice(0, 8)}...</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
