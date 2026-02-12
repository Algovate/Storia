"use client";

import { StoryArc, StoryKnowledgeBase } from "@/lib/ai/story/types";
import { Button } from "@/components/ui/Button";
import { BookOpen, Map, ArrowRight, Play } from "lucide-react";
import { StatusCard } from "./StatusCard";
import { SeriesBiblePanel } from "../settings/SeriesBiblePanel";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { useState } from "react";

interface SeriesOutlinePanelProps {
    seriesId: string;
    storyBible?: StoryKnowledgeBase;
    arcs?: StoryArc[];
    onPlanArcs?: () => void;
}

export function SeriesOutlinePanel({
    seriesId,
    storyBible,
    arcs = [],
    onPlanArcs
}: SeriesOutlinePanelProps) {
    const [showBibleDialog, setShowBibleDialog] = useState(false);

    if (!storyBible) {
        return (
            <div className="flex flex-col items-center justify-center p-12 text-center border-2 border-dashed rounded-lg bg-muted/20">
                <BookOpen className="w-12 h-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">大纲尚未生成</h3>
                <p className="text-muted-foreground mb-6 max-w-sm">
                    请先在“原著内容”标签页完成深度分析，生成系列圣经 (Series Bible)。
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            {/* Story Bible Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="border rounded-lg p-6 bg-card shadow-sm">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold flex items-center gap-2">
                            <BookOpen className="w-5 h-5 text-primary" />
                            世界圣经 (Story Bible)
                        </h3>
                        <Button variant="outline" size="sm" onClick={() => setShowBibleDialog(true)}>
                            查看完整设定
                            <ArrowRight className="w-4 h-4 ml-2" />
                        </Button>
                        <Dialog open={showBibleDialog} onOpenChange={setShowBibleDialog}>
                            <DialogContent className="max-w-4xl h-[85vh] overflow-y-auto">
                                <SeriesBiblePanel seriesId={seriesId} />
                            </DialogContent>
                        </Dialog>
                    </div>

                    <div className="space-y-4">
                        <div className="space-y-1">
                            <div className="text-sm font-medium text-muted-foreground">Logline</div>
                            <p className="text-sm">
                                {typeof storyBible.seriesSummary === 'string'
                                    ? storyBible.seriesSummary
                                    : storyBible.seriesSummary.logline || '暂无一句话梗概'}
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-4 pt-2">
                            <div className="p-3 bg-muted/40 rounded border text-center">
                                <div className="text-2xl font-bold">{storyBible.characters?.length || 0}</div>
                                <div className="text-xs text-muted-foreground">核心角色</div>
                            </div>
                            <div className="p-3 bg-muted/40 rounded border text-center">
                                <div className="text-2xl font-bold">{storyBible.worldRules?.length || 0}</div>
                                <div className="text-xs text-muted-foreground">世界规则</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Arcs Overview */}
                <div className="border rounded-lg p-6 bg-card shadow-sm">
                    <h3 className="text-lg font-semibold flex items-center gap-2 mb-4">
                        <Map className="w-5 h-5 text-primary" />
                        剧情篇章 (Story Arcs)
                    </h3>

                    {arcs.length === 0 ? (
                        <div className="text-center py-6">
                            <p className="text-muted-foreground mb-4">尚未规划剧情篇章</p>
                            <Button onClick={onPlanArcs}>
                                <Play className="w-4 h-4 mr-2" />
                                AI 自动规划 Arc
                            </Button>
                        </div>
                    ) : (
                        <div className="space-y-3 max-h-[250px] overflow-y-auto pr-2 custom-scrollbar">
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-sm font-medium text-muted-foreground">共 {arcs.length} 个篇章</span>
                                <Button variant="ghost" size="sm" onClick={onPlanArcs} className="h-8">
                                    重新规划
                                </Button>
                            </div>
                            {arcs.map((arc, index) => (
                                <div key={arc.id || index} className="p-3 bg-muted/30 border rounded hover:border-primary/50 transition-colors">
                                    <div className="flex justify-between items-start mb-1">
                                        <span className="font-medium text-sm">Arc {index + 1}: {arc.name}</span>
                                        <span className="text-xs bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
                                            约 {arc.suggestedEpisodes} 集
                                        </span>
                                    </div>
                                    <p className="text-xs text-muted-foreground line-clamp-2">
                                        {arc.description}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Detailed Arc View (Optional expansion) */}
            {arcs.length > 0 && (
                <div className="space-y-4">
                    <h3 className="font-semibold text-lg">篇章详情</h3>
                    <div className="grid gap-4">
                        {arcs.map((arc, index) => (
                            <StatusCard
                                key={arc.id || index}
                                title={`Arc ${index + 1}: ${arc.name}`}
                                icon={Map}
                                status="info"
                                statusText={`${arc.suggestedEpisodes} Episodes Planned`}
                            >
                                <div className="text-sm text-gray-600 space-y-2">
                                    <p>{arc.description}</p>
                                    <div className="flex gap-2 text-xs text-muted-foreground mt-2">
                                        <span>包含章节: {arc.chapterIds?.length || 0} 章</span>
                                        <span>•</span>
                                        <span>ID: {arc.id}</span>
                                    </div>
                                </div>
                            </StatusCard>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
