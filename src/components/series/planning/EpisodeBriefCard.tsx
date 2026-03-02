"use client";

import { Edit, Trash2, Play, Link2, Sparkles, GripVertical, Wand2 } from "lucide-react";
import { Button } from "@/components/ui";
import type { EpisodeBrief } from "@/types/planning";
import { getLinkedEpisodeId, hasLinkedEpisode } from "@/lib/utils/episodeBriefLink";

interface EpisodeBriefCardProps {
    brief: EpisodeBrief;
    arcName?: string;
    onEdit: (brief: EpisodeBrief) => void;
    onDelete: (id: string) => void;
    onCreateEpisode?: () => void;
    onExpandToStory?: () => void;
    className?: string;
    style?: React.CSSProperties;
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

const EPISODE_STATUS_STYLES: Record<string, { badge: string; label: string }> = {
    GENERATING: { badge: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20", label: "制作中" },
    READY: { badge: "bg-green-500/10 text-green-600 border-green-500/20", label: "已完成" },
    DRAFT: { badge: "bg-gray-500/10 text-gray-600 border-gray-500/20", label: "制作草稿" },
};

export function EpisodeBriefCard({
    brief,
    arcName,
    onEdit,
    onDelete,
    onCreateEpisode,
    onExpandToStory,
    className,
    style,
}: EpisodeBriefCardProps) {
    const statusStyle = STATUS_STYLES[brief.status] || STATUS_STYLES.draft;
    const linkedEpisode = brief.linkedEpisode;
    const hasEpisode = hasLinkedEpisode(brief);
    const linkedEpisodeId = getLinkedEpisodeId(brief);
    const episodeStatusStyle = linkedEpisode?.status ? EPISODE_STATUS_STYLES[linkedEpisode.status] : null;

    const handleCardClick = () => {
        onEdit(brief);
    };

    return (
        <div
            onClick={handleCardClick}
            style={style}
            className={`group relative p-4 rounded-xl border transition-all cursor-pointer ${statusStyle.bg} hover:border-primary/50 hover:shadow-sm ${className || ""}`}
        >
            {/* Drag Handle (for future DnD) - Only visual for now */}
            <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-50 transition-opacity cursor-grab">
                <GripVertical className="h-4 w-4 text-muted-foreground" />
            </div>

            {/* Header */}
            <div className="flex items-start gap-3 mb-3">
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

                        {linkedEpisode && episodeStatusStyle && (
                            <span className={`text-[10px] px-2 py-0.5 rounded-full border flex items-center gap-0.5 ${episodeStatusStyle.badge}`}>
                                <Link2 className="h-2.5 w-2.5" />
                                {episodeStatusStyle.label}
                            </span>
                        )}

                        {arcName && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 border border-amber-500/20 flex items-center gap-0.5">
                                <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" /><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" /><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" /></svg>
                                {arcName}
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Synopsis */}
            <p className="text-sm text-muted-foreground line-clamp-none whitespace-normal break-words leading-relaxed mb-4">
                {brief.synopsis}
            </p>

            {/* Footer Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-border/50">
                {/* Left: Actions */}
                <div className="flex items-center gap-3">
                    {hasEpisode && linkedEpisodeId && (
                        <a
                            href={`/episodes/${linkedEpisodeId}/panels`}
                            onClick={(e) => e.stopPropagation()}
                            className="text-xs text-primary hover:underline flex items-center gap-1"
                        >
                            <Link2 className="h-3 w-3" />
                            查看剧集
                        </a>
                    )}

                    <div className="flex gap-1.5">
                        {onExpandToStory && (
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onExpandToStory();
                                }}
                            >
                                <Wand2 className="h-3 w-3 mr-1" />
                                {hasEpisode ? "AI 重新展开" : "AI 展开剧本"}
                            </Button>
                        )}
                        {!hasEpisode && onCreateEpisode && (
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onCreateEpisode();
                                }}
                            >
                                <Play className="h-3 w-3 mr-1" />
                                创建剧集
                            </Button>
                        )}
                    </div>
                </div>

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
