"use client";

import { useState } from "react";
import { Plus, PlayCircle, Loader2, CheckSquare, Square, X, FileText } from "lucide-react";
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
    selectedIds?: Set<string>;
    onSelectionChange?: (id: string, selected: boolean) => void;
}

export function EpisodeBriefGrid({
    briefs,
    seriesId,
    onAddBrief,
    onEditBrief,
    onDeleteBrief,
    onBatchCreate,
    onBriefsUpdated,
    selectedIds: externalSelectedIds,
    onSelectionChange,
}: EpisodeBriefGridProps) {
    const [internalSelectedIds, setInternalSelectedIds] = useState<Set<string>>(new Set());
    const [isCreating, setIsCreating] = useState(false);
    const [isSelectionMode, setIsSelectionMode] = useState(false);

    // Use external state if available, otherwise internal
    const selectedIds = externalSelectedIds || internalSelectedIds;

    const handleSelect = (id: string, selected: boolean) => {
        if (onSelectionChange) {
            onSelectionChange(id, selected);
        } else {
            const newSet = new Set(internalSelectedIds);
            if (selected) {
                newSet.add(id);
            } else {
                newSet.delete(id);
            }
            setInternalSelectedIds(newSet);
        }
    };

    // Count briefs without episodes (selectable)
    const unboundBriefs = briefs.filter((b) => !b.episodeId);
    const unboundCount = unboundBriefs.length;

    const handleSelectAll = () => {
        if (selectedIds.size === unboundCount) {
            // Deselect all
            if (onSelectionChange) {
                unboundBriefs.forEach((b) => onSelectionChange(b.id, false));
            } else {
                setInternalSelectedIds(new Set());
            }
        } else {
            // Select all
            if (onSelectionChange) {
                unboundBriefs.forEach((b) => onSelectionChange(b.id, true));
            } else {
                setInternalSelectedIds(new Set(unboundBriefs.map((b) => b.id)));
            }
        }
    };

    const handleClearSelection = () => {
        if (onSelectionChange) {
            Array.from(selectedIds).forEach((id) => onSelectionChange(id, false));
        } else {
            setInternalSelectedIds(new Set());
        }
        setIsSelectionMode(false);
    };

    const handleBatchCreate = async () => {
        if (selectedIds.size === 0 || !onBatchCreate) return;
        setIsCreating(true);
        try {
            await onBatchCreate(Array.from(selectedIds));
            handleClearSelection();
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

                <div className="flex items-center gap-2">
                    {unboundCount > 0 && onBatchCreate && (
                        <Button
                            variant={isSelectionMode ? "secondary" : "outline"}
                            size="sm"
                            onClick={() => setIsSelectionMode(!isSelectionMode)}
                        >
                            {isSelectionMode ? (
                                <>
                                    <CheckSquare className="h-4 w-4 mr-2" />
                                    选择模式
                                </>
                            ) : (
                                <>
                                    <Square className="h-4 w-4 mr-2" />
                                    批量选择
                                </>
                            )}
                        </Button>
                    )}
                    <Button size="sm" onClick={onAddBrief}>
                        <Plus className="h-4 w-4 mr-2" />
                        添加分集
                    </Button>
                </div>
            </div>

            {/* Grid */}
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
                        isSelectionMode={isSelectionMode}
                    />
                ))}
            </div>

            {/* Floating Action Bar */}
            {(isSelectionMode || selectedIds.size > 0) && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-bottom-4 duration-200">
                    <div className="flex items-center gap-3 px-4 py-3 rounded-full shadow-lg border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
                        <span className="text-sm font-medium whitespace-nowrap">
                            已选择 {selectedIds.size} 个分集
                        </span>

                        <div className="h-4 w-px bg-border" />

                        <Button variant="ghost" size="sm" onClick={handleSelectAll}>
                            {selectedIds.size === unboundCount ? "取消全选" : "全选"}
                        </Button>

                        <Button variant="ghost" size="sm" onClick={handleClearSelection}>
                            <X className="h-4 w-4 mr-1" />
                            取消
                        </Button>

                        <div className="h-4 w-px bg-border" />

                        <Button
                            size="sm"
                            onClick={handleBatchCreate}
                            disabled={selectedIds.size === 0 || isCreating}
                            className="bg-purple-600 hover:bg-purple-700 text-white"
                        >
                            {isCreating ? (
                                <>
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    创建中...
                                </>
                            ) : (
                                <>
                                    <PlayCircle className="h-4 w-4 mr-2" />
                                    批量创建剧集
                                </>
                            )}
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}
