"use client";

import { useEffect, useState } from "react";
import type { KeyboardEvent } from "react";
import { Badge, Separator, DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, Button, useToast } from "@/components/ui";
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
    onTargetDurationChange?: (value: number) => Promise<void>;
}

export function ToolbarStats({
    project,
    panels,
    generatedCount,
    panelsWithAudio,
    panelsWithSfx,
    panelsWithVideo,
    onTargetDurationChange,
}: ToolbarStatsProps) {
    const toast = useToast();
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
    const [targetInput, setTargetInput] = useState<string>(String(targetDuration));
    const [isSavingTarget, setIsSavingTarget] = useState(false);

    useEffect(() => {
        setTargetInput(String(targetDuration));
    }, [targetDuration]);

    const commitTargetDuration = async (value: number) => {
        if (!onTargetDurationChange || Number.isNaN(value)) return;
        setIsSavingTarget(true);
        try {
            await onTargetDurationChange(value);
        } catch (error) {
            console.error("Failed to update target duration:", error);
            toast.error("目标时长更新失败");
            setTargetInput(String(targetDuration));
        } finally {
            setIsSavingTarget(false);
        }
    };

    const handleTargetCommit = () => {
        const nextValue = Number(targetInput);
        if (!Number.isFinite(nextValue)) {
            toast.error("请输入有效数字");
            setTargetInput(String(targetDuration));
            return;
        }
        const clamped = Math.min(600, Math.max(30, Math.round(nextValue)));
        if (clamped !== nextValue) {
            setTargetInput(String(clamped));
        }
        if (clamped === targetDuration) return;
        void commitTargetDuration(clamped);
    };

    const handleTargetKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter") {
            event.currentTarget.blur();
        }
    };

    const applyPreset = (value: number) => {
        setTargetInput(String(value));
        if (value !== targetDuration) {
            void commitTargetDuration(value);
        }
    };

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
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] uppercase tracking-wide text-muted-foreground">目标</span>
                            <div className="flex items-center gap-1">
                                <input
                                    type="number"
                                    min={30}
                                    max={600}
                                    step={1}
                                    value={targetInput}
                                    onChange={(event) => setTargetInput(event.target.value)}
                                    onBlur={handleTargetCommit}
                                    onKeyDown={handleTargetKeyDown}
                                    disabled={!project || !onTargetDurationChange || isSavingTarget}
                                    className="w-16 h-6 px-1.5 rounded border border-input bg-background text-[11px] text-foreground"
                                />
                                <span className="text-[10px] text-muted-foreground">s</span>
                            </div>
                            <div className="flex items-center gap-1">
                                {[60, 180, 300].map((value) => (
                                    <button
                                        key={value}
                                        type="button"
                                        onClick={() => applyPreset(value)}
                                        className={`h-5 px-1.5 rounded border text-[10px] ${targetDuration === value
                                            ? "border-primary text-primary bg-primary/10"
                                            : "border-border text-muted-foreground hover:text-foreground"
                                            }`}
                                    >
                                        {value}
                                    </button>
                                ))}
                            </div>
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
