"use client";

import { Plus, FileText } from "lucide-react";
import { Button } from "@/components/ui";
import { EpisodeBriefCard } from "./EpisodeBriefCard";
import type { EpisodeBrief } from "@/types/planning";
import { hasLinkedEpisode } from "@/lib/utils/episodeBriefLink";

interface EpisodeBriefGridProps {
    briefs: EpisodeBrief[];
    seriesId: string;
    arcMap?: Record<string, string>;
    onAddBrief: () => void;
    onEditBrief: (brief: EpisodeBrief) => void;
    onDeleteBrief: (id: string) => void;
    onReorder: (briefIds: string[]) => void;
    onCreateEpisode: (brief: EpisodeBrief) => void;
    onExpandToStory?: (brief: EpisodeBrief) => void;
}

export function EpisodeBriefGrid({
    briefs,
    seriesId,
    arcMap,
    onAddBrief,
    onEditBrief,
    onDeleteBrief,
    onReorder,
    onCreateEpisode,
    onExpandToStory,
}: EpisodeBriefGridProps) {
    // Count briefs without episodes
    const unboundBriefs = briefs.filter((brief) => !hasLinkedEpisode(brief));
    const unboundCount = unboundBriefs.length;

    // Empty State
    if (!briefs || briefs.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-16 border-2 border-dashed rounded-xl bg-card/50">
                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                    <FileText className="h-8 w-8 text-muted-foreground" />
                </div>
                <h3 className="font-medium text-lg mb-2">暂无分集规划</h3>
                <p className="text-sm text-muted-foreground mb-6 text-center max-w-md">
                    使用「AI 智能分集」根据大纲自动生成，或「手动添加」创建分集规划
                </p>
                <div className="flex gap-3">
                    <Button onClick={onAddBrief}>
                        <Plus className="h-4 w-4 mr-2" />
                        创建首个分集
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-4 pb-20">
            {/* Header */}
            <div className="flex justify-between items-center flex-wrap gap-3">
                <div>
                    <h3 className="text-lg font-medium">分集规划</h3>
                    <p className="text-sm text-muted-foreground">
                        共 {briefs.length} 集 · {unboundCount} 个待创建
                    </p>
                </div>

                <Button size="sm" onClick={onAddBrief} className="hidden md:flex">
                    <Plus className="h-4 w-4 mr-2" />
                    添加分集
                </Button>
            </div>

            {/* Grid - Will be wrapped with DnD context */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {briefs.map((brief) => (
                    <EpisodeBriefCard
                        key={brief.id}
                        brief={brief}
                        arcName={brief.arcId && arcMap ? arcMap[brief.arcId] : undefined}
                        onEdit={onEditBrief}
                        onDelete={onDeleteBrief}
                        onCreateEpisode={!hasLinkedEpisode(brief) ? () => onCreateEpisode(brief) : undefined}
                        onExpandToStory={onExpandToStory ? () => onExpandToStory(brief) : undefined}
                    />
                ))}
            </div>
        </div>
    );
}
