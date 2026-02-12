"use client";

import { useState } from "react";
import { ParsedChapter, StoryArc } from "@/lib/ai/story/types";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { EditArcDialog } from "./EditArcDialog";
import { useArcPlanning } from "@/hooks/useArcPlanning";
import { ArcCard } from "./ArcCard";
import { WorldviewPreview } from "./WorldviewPreview";

interface ArcPlannerProps {
    seriesId: string;
    chapters: ParsedChapter[];
    initialArcs: StoryArc[];
    onArcsUpdated: (arcs: StoryArc[]) => void;
    onEpisodesGenerated?: () => void;
    storyBible?: any;
    className?: string; // New prop
    compact?: boolean; // New prop
}

export function ArcPlanner({
    seriesId,
    chapters,
    initialArcs,
    onArcsUpdated,
    onEpisodesGenerated,
    storyBible,
    className,
    compact = false
}: ArcPlannerProps) {
    const { success } = useToast();

    const {
        arcs,
        isPlanning,
        planningArcIds,
        editingArc,
        setEditingArc,
        planArcs,
        planEpisodes,
        updateArc
    } = useArcPlanning({
        seriesId,
        initialArcs,
        onArcsUpdated,
        onEpisodesGenerated
    });

    return (
        <div className={`h-full flex flex-col gap-4 ${className || ""}`}>
            {!compact && (
                <>
                    <div className="flex justify-between items-center">
                        <div>
                            <h4 className="font-medium">剧情篇章 ({arcs.length})</h4>
                            <p className="text-sm text-muted-foreground">宏观剧情规划</p>
                        </div>
                        <div className="flex gap-2">
                            {storyBible && (
                                <Button variant="outline" onClick={() => {
                                    success("已加载系列圣经，可在“系列圣经”页面查看完整详情");
                                }}>
                                    查看设定集
                                </Button>
                            )}
                        </div>
                    </div>

                    <WorldviewPreview storyBible={storyBible} />
                </>
            )}

            <ScrollArea className={`flex-1 ${compact ? "pr-2" : "-mx-4 px-4"}`}>
                <div className="space-y-4 pb-4">
                    {arcs.map((arc) => (
                        <ArcCard
                            key={arc.id}
                            arc={arc}
                            isPlanningEpisodes={planningArcIds.has(arc.id)}
                            onPlanEpisodes={planEpisodes}
                            onEdit={setEditingArc}
                        />
                    ))}

                    {arcs.length === 0 && !isPlanning && (
                        <div className="text-center p-8 border border-dashed rounded-lg bg-muted/20">
                            <p className="text-muted-foreground mb-4">暂无篇章规划。</p>
                            <Button variant="ghost" onClick={planArcs}>
                                使用 AI 生成
                            </Button>
                        </div>
                    )}
                </div>
            </ScrollArea>

            <EditArcDialog
                open={!!editingArc}
                onOpenChange={(open) => !open && setEditingArc(null)}
                arc={editingArc}
                onSave={updateArc}
            />
        </div >
    );
}
