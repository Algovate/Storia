"use client";

import { useEffect, useState } from "react";
import { Badge, Separator, DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, Button } from "@/components/ui";
import { RepresentationTypeBadge } from "@/components/project";
import { Clock, Image as ImageIcon, Mic, Volume2, Video, BarChart2 } from "lucide-react";
import type { Project, Panel } from "@/types/project";
import { getStylePreset } from "@/lib/styleProfiles";
import { calculateProjectTimeline, formatTime, getTotalDuration } from "@/lib/timelineConfig";

export interface ToolbarStatsProps {
    project: Project | null;
    panels: Panel[];
    generatedCount: number;
    panelsWithAudio: number;
    panelsWithSfx: number;
    panelsWithVideo: number;
}

export function ToolbarStats({
    project,
    panels,
    generatedCount,
    panelsWithAudio,
    panelsWithSfx,
    panelsWithVideo,
}: ToolbarStatsProps) {
    const styleLabel = project?.representationType
        ? (getStylePreset(project.representationType, project.stylePreset)?.label || (project.styleDetail ? "自定义风格" : null))
        : null;
    const totalDuration = getTotalDuration(
        calculateProjectTimeline(
            panels.map((panel) => ({
                order: panel.order,
                rhythmTag: panel.rhythmTag,
                videoDuration: panel.videoDuration ?? null,
            }))
        )
    );
    const targetDuration = project?.targetDuration ?? 180;
    const deltaSeconds = totalDuration - targetDuration;
    const deltaAbs = Math.abs(deltaSeconds);
    const deltaLabel = deltaAbs < 1 ? "对齐" : `${deltaSeconds > 0 ? "+" : "-"}${formatTime(deltaAbs)}`;
    const deltaClass = deltaAbs < 2
        ? "text-emerald-600"
        : deltaSeconds > 0
            ? "text-red-600"
            : "text-amber-600";
    return (
        <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <ImageIcon className="h-4 w-4 text-primary" />
                </div>
                <div className="flex flex-col">
                    <h1 className="text-sm font-semibold leading-none hidden sm:block">创作工坊</h1>
                </div>
            </div>

            {project && (
                <>
                    <Separator orientation="vertical" className="h-4 mx-1" />
                    <RepresentationTypeBadge representationType={project.representationType} size="sm" />
                    {styleLabel && (
                        <Badge
                            variant="outline"
                            className="h-6 font-normal text-xs px-2 truncate max-w-[100px]"
                            title={project.styleDetail || undefined}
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
                        <div className="flex items-center gap-1" title="预计总时长">
                            <Clock className="h-3.5 w-3.5" />
                            <span className="font-medium">{formatTime(totalDuration)}</span>
                        </div>
                        <div className={`flex items-center gap-1 ${deltaClass}`} title="目标偏差">
                            <span className="text-[10px] uppercase tracking-wide">偏差</span>
                            <span className="font-medium">{deltaLabel}</span>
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
                                    <h4 className="font-medium text-sm text-foreground">项目进度统计</h4>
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
