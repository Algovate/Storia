"use client";

import { Edit, Trash2, Play, Link2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui";
import type { EpisodeBrief } from "@/types/planning";

interface EpisodeBriefCardProps {
    brief: EpisodeBrief;
    isSelected?: boolean;
    onSelect?: (id: string, selected: boolean) => void;
    onEdit: (brief: EpisodeBrief) => void;
    onDelete: (id: string) => void;
    onCreateEpisode?: (brief: EpisodeBrief) => void;
}

const STATUS_COLORS: Record<string, string> = {
    approved: "bg-green-500/10 text-green-500 border-green-500/20",
    generated: "bg-blue-500/10 text-blue-500 border-blue-500/20",
    draft: "bg-muted text-muted-foreground border-border",
};

const STATUS_LABELS: Record<string, string> = {
    draft: "草稿",
    approved: "已审核",
    generated: "已生成",
};

export function EpisodeBriefCard({
    brief,
    isSelected,
    onSelect,
    onEdit,
    onDelete,
    onCreateEpisode,
}: EpisodeBriefCardProps) {
    const statusColor = STATUS_COLORS[brief.status] || STATUS_COLORS.draft;
    const hasEpisode = !!brief.episodeId;

    return (
        <div className={`group relative p-4 rounded-xl border bg-card transition-colors ${isSelected ? "border-primary ring-2 ring-primary/20" : "hover:border-primary/50"
            }`}>
            {/* Selection Checkbox */}
            {onSelect && (
                <div className="absolute top-3 left-3">
                    <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) => onSelect(brief.id, e.target.checked)}
                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                </div>
            )}

            <div className={`flex justify-between items-start mb-2 ${onSelect ? "pl-6" : ""}`}>
                <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-mono text-muted-foreground">E{brief.episodeNumber}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${statusColor}`}>
                        {STATUS_LABELS[brief.status] || brief.status}
                    </span>
                    {brief.splitMethod === 'ai' && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-500 border border-purple-500/20 flex items-center gap-1">
                            <Sparkles className="h-3 w-3" />
                            AI
                            {brief.splitConfidence && (
                                <span className="opacity-70">
                                    {Math.round(brief.splitConfidence * 100)}%
                                </span>
                            )}
                        </span>
                    )}
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => onEdit(brief)}>
                        <Edit className="h-3 w-3" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => onDelete(brief.id)}>
                        <Trash2 className="h-3 w-3" />
                    </Button>
                </div>
            </div>

            <h4 className="font-medium mb-2">{brief.title || `Episode ${brief.episodeNumber}`}</h4>
            <p className="text-sm text-muted-foreground line-clamp-3 mb-3">
                {brief.synopsis}
            </p>

            {/* Episode Link or Create Button */}
            <div className="flex items-center justify-between mt-3 pt-3 border-t">
                {hasEpisode ? (
                    <a
                        href={`/episodes/${brief.episodeId}/panels`}
                        className="text-xs text-primary hover:underline flex items-center gap-1"
                    >
                        <Link2 className="h-3 w-3" />
                        已关联剧集
                    </a>
                ) : (
                    onCreateEpisode && (
                        <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => onCreateEpisode(brief)}
                        >
                            <Play className="h-3 w-3 mr-1" />
                            创建剧集
                        </Button>
                    )
                )}

                {renderFocusCharacters(brief.focusCharacters)}
            </div>
        </div>
    );
}

function renderFocusCharacters(focusCharacters: unknown): React.ReactNode {
    if (!focusCharacters) return null;
    try {
        const chars = typeof focusCharacters === 'string'
            ? JSON.parse(focusCharacters) as unknown[]
            : focusCharacters;
        if (Array.isArray(chars) && chars.length > 0) {
            return (
                <div className="text-xs text-muted-foreground">
                    {chars.length} 角色
                </div>
            );
        }
        return null;
    } catch {
        return null;
    }
}
