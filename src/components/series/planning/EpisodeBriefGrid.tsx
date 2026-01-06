"use client";

import { useState } from "react";
import { Plus, PlayCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui";
import { EpisodeBriefCard } from "./EpisodeBriefCard";
import type { EpisodeBrief } from "@/types/planning";

interface EpisodeBriefGridProps {
    briefs: EpisodeBrief[];
    seriesId: string;
    onAddBrief: () => void;
    onEditBrief: (brief: EpisodeBrief) => void;
    onDeleteBrief: (id: string) => void;
    onBatchCreate?: (briefIds: string[]) => Promise<void>;
    onBriefsUpdated?: () => void;
}

export function EpisodeBriefGrid({
    briefs,
    seriesId,
    onAddBrief,
    onEditBrief,
    onDeleteBrief,
    onBatchCreate,
    onBriefsUpdated,
}: EpisodeBriefGridProps) {
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isCreating, setIsCreating] = useState(false);

    const handleSelect = (id: string, selected: boolean) => {
        const newSet = new Set(selectedIds);
        if (selected) {
            newSet.add(id);
        } else {
            newSet.delete(id);
        }
        setSelectedIds(newSet);
    };

    const handleSelectAll = () => {
        const unboundBriefs = briefs.filter(b => !b.episodeId);
        if (selectedIds.size === unboundBriefs.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(unboundBriefs.map(b => b.id)));
        }
    };

    const handleBatchCreate = async () => {
        if (selectedIds.size === 0 || !onBatchCreate) return;
        setIsCreating(true);
        try {
            await onBatchCreate(Array.from(selectedIds));
            setSelectedIds(new Set());
            onBriefsUpdated?.();
        } finally {
            setIsCreating(false);
        }
    };

    const handleCreateSingle = async (brief: EpisodeBrief) => {
        if (!onBatchCreate) return;
        setIsCreating(true);
        try {
            await onBatchCreate([brief.id]);
            onBriefsUpdated?.();
        } finally {
            setIsCreating(false);
        }
    };

    // Count briefs without episodes
    const unboundCount = briefs.filter(b => !b.episodeId).length;

    if (!briefs || briefs.length === 0) {
        return (
            <div className="text-center py-12 border-2 border-dashed rounded-xl bg-card/50">
                <p className="text-muted-foreground font-medium mb-4">暂无分集规划</p>
                <Button onClick={onAddBrief}>
                    <Plus className="h-4 w-4 mr-2" />
                    创建首个分集
                </Button>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center flex-wrap gap-3">
                <h3 className="text-lg font-medium">分集规划 ({briefs.length})</h3>
                <div className="flex items-center gap-2">
                    {unboundCount > 0 && onBatchCreate && (
                        <>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleSelectAll}
                            >
                                {selectedIds.size === unboundCount ? "取消全选" : `全选 (${unboundCount})`}
                            </Button>
                            {selectedIds.size > 0 && (
                                <Button
                                    size="sm"
                                    onClick={handleBatchCreate}
                                    disabled={isCreating}
                                >
                                    {isCreating ? (
                                        <>
                                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                            创建中...
                                        </>
                                    ) : (
                                        <>
                                            <PlayCircle className="h-4 w-4 mr-2" />
                                            批量创建剧集 ({selectedIds.size})
                                        </>
                                    )}
                                </Button>
                            )}
                        </>
                    )}
                    <Button size="sm" onClick={onAddBrief}>
                        <Plus className="h-4 w-4 mr-2" />
                        添加分集
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {briefs.map((brief) => (
                    <EpisodeBriefCard
                        key={brief.id}
                        brief={brief}
                        isSelected={selectedIds.has(brief.id)}
                        onSelect={!brief.episodeId ? handleSelect : undefined}
                        onEdit={onEditBrief}
                        onDelete={onDeleteBrief}
                        onCreateEpisode={!brief.episodeId && onBatchCreate ? handleCreateSingle : undefined}
                    />
                ))}
            </div>
        </div>
    );
}
