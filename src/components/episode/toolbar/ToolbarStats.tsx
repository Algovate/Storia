"use client";

import { useEffect, useState } from "react";
import { Badge, Separator, DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, Button } from "@/components/ui";
import { RepresentationTypeBadge } from "@/components/episode";
import { Clock, Image as ImageIcon, Mic, Volume2, Video, BarChart2 } from "lucide-react";
import type { Episode, Panel } from "@/types/episode";
import { getStylePreset } from "@/lib/style/profiles";
import { calculateEpisodeTimeline, formatTime, getTotalDuration } from "@/lib/config/timeline";
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";

export interface ToolbarStatsProps {
    episode: Episode | null;
    panels: Panel[];
    generatedCount: number;
    panelsWithAudio: number;
    panelsWithSfx: number;
    panelsWithVideo: number;
}

export function ToolbarStats({
    episode,
    panels,
    generatedCount,
    panelsWithAudio,
    panelsWithSfx,
    panelsWithVideo,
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

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm" className="h-6 px-1.5 gap-1 text-xs text-muted-foreground hover:text-foreground">
                                    <BarChart2 className="h-3.5 w-3.5" />
                                    <span>进度</span>
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="w-64 p-3" align="start">
                                <div className="space-y-3">
                                    <h4 className="font-medium text-sm text-foreground">剧集进度统计</h4>
                                    <div className="grid grid-cols-2 gap-2 text-xs">
                                        <div className="flex items-center justify-between p-2 rounded bg-muted/50">
                                            <span className="flex items-center gap-1.5 text-muted-foreground">
                                                <ImageIcon className="h-3 w-3" /> 图片
                                            </span>
                                            <span className="font-mono">{generatedCount}/{panels.length}</span>
                                        </div>
                                        <div className="flex items-center justify-between p-2 rounded bg-muted/50">
                                            <span className="flex items-center gap-1.5 text-muted-foreground">
                                                <Mic className="h-3 w-3" /> 配音
                                            </span>
                                            <span className="font-mono">{panelsWithAudio}</span>
                                        </div>
                                        <div className="flex items-center justify-between p-2 rounded bg-muted/50">
                                            <span className="flex items-center gap-1.5 text-muted-foreground">
                                                <Volume2 className="h-3 w-3" /> 音效
                                            </span>
                                            <span className="font-mono">{panelsWithSfx}</span>
                                        </div>
                                        <div className="flex items-center justify-between p-2 rounded bg-muted/50">
                                            <span className="flex items-center gap-1.5 text-muted-foreground">
                                                <Video className="h-3 w-3" /> 视频
                                            </span>
                                            <span className="font-mono">{panelsWithVideo}</span>
                                        </div>
                                    </div>
                                </div>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </>
            )}
        </div>
    );
}
