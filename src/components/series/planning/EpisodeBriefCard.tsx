"use client";

import { Edit, Trash2, Play, Link2, Sparkles, GripVertical } from "lucide-react";
import { Button } from "@/components/ui";
import type { EpisodeBrief } from "@/types/planning";

interface EpisodeBriefCardProps {
    brief: EpisodeBrief;
    isSelected?: boolean;
    onSelect?: (id: string, selected: boolean) => void;
    onEdit: (brief: EpisodeBrief) => void;
    onDelete: (id: string) => void;
    onCreateEpisode?: (brief: EpisodeBrief) => void;
    isSelectionMode?: boolean;
}

const STATUS_STYLES: Record<string, { bg: string; badge: string; label: string }> = {
    approved: {
        bg: "bg-gradient-to-br from-green-500/5 to-card",
        badge: "bg-green-500/10 text-green-600 border-green-500/20",
        label: "已审核",
    },
    generated: {
        bg: "bg-gradient-to-br from-blue-500/5 to-card",
        badge: "bg-blue-500/10 text-blue-600 border-blue-500/20",
        label: "已生成",
    },
    draft: {
        bg: "bg-card",
        badge: "bg-muted text-muted-foreground border-border",
        label: "草稿",
    },
};

export function EpisodeBriefCard({
    brief,
    isSelected,
    onSelect,
    onEdit,
    onDelete,
    onCreateEpisode,
    isSelectionMode,
}: EpisodeBriefCardProps) {
    const statusStyle = STATUS_STYLES[brief.status] || STATUS_STYLES.draft;
    const hasEpisode = !!brief.episodeId;

    const handleCardClick = () => {
        if (isSelectionMode && onSelect && !hasEpisode) {
            onSelect(brief.id, !isSelected);
        } else {
            onEdit(brief);
        }
    };

    return (
        <div
            onClick={handleCardClick}
            className={`group relative p-4 rounded-xl border transition-all cursor-pointer ${statusStyle.bg} ${isSelected
                    ? "border-primary ring-2 ring-primary/20 shadow-md"
                    : "hover:border-primary/50 hover:shadow-sm"
                }`}
        >
            {/* Selection Checkbox (visible in selection mode) */}
            {isSelectionMode && onSelect && !hasEpisode && (
                <div className="absolute top-3 left-3 z-10">
                    <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) => {
                            e.stopPropagation();
                            onSelect(brief.id, e.target.checked);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
                    />
                </div>
            )}

            {/* Drag Handle (for future DnD) */}
            <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-50 transition-opacity cursor-grab">
                <GripVertical className="h-4 w-4 text-muted-foreground" />
            </div>

            {/* Header */}
            <div className={`flex items-start gap-3 mb-3 ${isSelectionMode && !hasEpisode ? "pl-6" : ""}`}>
                {/* Episode Number */}
                <div className="shrink-0 w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <span className="text-sm font-bold text-primary">
                        {brief.episodeNumber}
                    </span>
                </div>

                <div className="flex-1 min-w-0">
                    {/* Title */}
                    <h4 className="font-medium truncate">
                        {brief.title || `第 ${brief.episodeNumber} 集`}
                    </h4>

                    {/* Badges */}
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border ${statusStyle.badge}`}>
                            {statusStyle.label}
                        </span>

                        {brief.splitMethod === "ai" && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-500 border border-purple-500/20 flex items-center gap-0.5">
                                <Sparkles className="h-2.5 w-2.5" />
                                AI
                                {brief.splitConfidence && (
                                    <span className="opacity-70">
                                        {Math.round(brief.splitConfidence * 100)}%
                                    </span>
                                )}
                            </span>
                        )}

                        {hasEpisode && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500 border border-blue-500/20 flex items-center gap-0.5">
                                <Link2 className="h-2.5 w-2.5" />
                                已关联
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Synopsis */}
            <p className="text-sm text-muted-foreground line-clamp-3 leading-relaxed mb-4">
                {brief.synopsis}
            </p>

            {/* Footer Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-border/50">
                {/* Left: Episode Link or Create Button */}
                {hasEpisode ? (
                    <a
                        href={`/episodes/${brief.episodeId}/panels`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-xs text-primary hover:underline flex items-center gap-1"
                    >
                        <Link2 className="h-3 w-3" />
                        查看剧集
                    </a>
                ) : onCreateEpisode ? (
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={(e) => {
                            e.stopPropagation();
                            onCreateEpisode(brief);
                        }}
                    >
                        <Play className="h-3 w-3 mr-1" />
                        创建剧集
                    </Button>
                ) : (
                    <div />
                )}

                {/* Right: Edit/Delete Actions */}
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={(e) => {
                            e.stopPropagation();
                            onEdit(brief);
                        }}
                        title="编辑"
                    >
                        <Edit className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={(e) => {
                            e.stopPropagation();
                            onDelete(brief.id);
                        }}
                        title="删除"
                    >
                        <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                </div>
            </div>
        </div>
    );
}
