"use client";
import { Badge, Separator } from "@/components/ui";
import { RepresentationTypeBadge } from "@/components/episode";
import { Clock } from "lucide-react";
import type { Episode, Panel } from "@/types/episode";
import { getStylePreset } from "@/lib/style/profiles";
import { calculateEpisodeTimeline, formatTime, getTotalDuration } from "@/lib/config/timeline";
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";

export interface ToolbarStatsProps {
    episode: Episode | null;
    panels: Panel[];
}

export function ToolbarStats({
    episode,
    panels,
}: ToolbarStatsProps) {
    const styleLabel = episode?.representationType
        ? (getStylePreset(episode.representationType, episode.stylePreset)?.label || (episode.styleDetail ? "自定义风格" : null))
        : null;
    const totalDuration = getTotalDuration(
        calculateEpisodeTimeline(
            panels.map((panel) => ({
                order: panel.order,
                rhythmTag: panel.rhythmTag,
                videoDuration: panel.videoDuration ?? null,
            }))
        )
    );
    const targetDuration = episode?.targetDuration ?? EPISODE_DEFAULTS.targetDuration;
    const deltaSeconds = totalDuration - targetDuration;
    const deltaAbs = Math.abs(deltaSeconds);
    const isAligned = deltaAbs < 1;
    const isOver = deltaSeconds > 0;

    const statusLabel = isAligned ? "时长达标" : (isOver ? "超时" : "还需");
    const statusValue = isAligned ? "" : formatTime(deltaAbs);

    const deltaClass = isAligned
        ? "text-emerald-600"
        : isOver
            ? "text-amber-600"
            : "text-blue-600";

    return (
        <div className="flex items-center gap-2 min-w-0">
            {episode && (
                <>
                    <RepresentationTypeBadge representationType={episode.representationType} size="sm" />
                    {styleLabel && (
                        <Badge
                            variant="outline"
                            className="h-6 font-normal text-xs px-2 truncate max-w-[100px]"
                            title={episode.styleDetail || undefined}
                        >
                            {styleLabel}
                        </Badge>
                    )}
                    {/* Video Mode Badge */}
                    <Badge
                        variant="outline"
                        className={`h-6 font-medium text-xs px-2 ${episode.videoMode === "narrative"
                                ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800"
                                : "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800"
                            }`}
                    >
                        {episode.videoMode === "narrative" ? "解说" : "剧情"}
                    </Badge>
                </>
            )}

            {panels.length > 0 && (
                <>
                    <Separator orientation="vertical" className="h-4 mx-1 hidden md:block" />
                    <div className="hidden md:flex items-center gap-3 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1" title={`当前时长 (${formatTime(targetDuration)} 目标)`}>
                            <Clock className="h-3.5 w-3.5" />
                            <span className="font-medium">{formatTime(totalDuration)}</span>
                        </div>
                        <div className={`flex items-center gap-1 ${deltaClass}`} title="与目标时长的差距">
                            <span className="text-[10px] uppercase tracking-wide">{statusLabel}</span>
                            <span className="font-medium">{statusValue}</span>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
