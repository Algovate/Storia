"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import { Button, Card, CardContent, useToast } from "@/components/ui";
import { Wand2, Music2, Loader2, Play, XCircle } from "lucide-react";
import type { Episode, Panel } from "@/types/episode";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";
import type { AsyncTask } from "@/types/task";
import type { AudioSegmentStrategy } from "@/hooks/panels/useVideoConfig";
import { formatTime } from "@/lib/config/timeline";
import { parseSoundDesignSpec } from "@/lib/audio/soundDesign";
import { BGMPlayer } from "@/components/episode/bgm/BGMPlayer";

function isGeneratedTrackId(trackId: string) {
    return /^[0-9a-f]{24,}$/i.test(trackId);
}

function buildSegmentAudioUrl(trackId: string) {
    if (isGeneratedTrackId(trackId)) {
        return `/music/bgm_${trackId}.mp3`;
    }
    return `/music/${trackId}.mp3`;
}

interface PlanDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    episodeId: string;
    episode?: Episode | null;
    panels: Panel[];
    currentTotalDuration?: number | null;
    targetDuration?: number | null;
    onJumpToPanel?: (panelId: string) => void;
    audioSegmentStrategy: AudioSegmentStrategy;
    onAudioSegmentStrategyChange: (value: AudioSegmentStrategy) => void;
    onTargetDurationChange?: (value: number) => Promise<void>;
}

export function PlanDrawer({
    isOpen,
    onClose,
    episodeId,
    episode,
    panels,
    currentTotalDuration,
    targetDuration,
    onJumpToPanel,
    audioSegmentStrategy,
    onAudioSegmentStrategyChange,
    onTargetDurationChange,
}: PlanDrawerProps) {
    const toast = useToast();
    const [isApplyingAudioPlan, setIsApplyingAudioPlan] = useState(false);
    const [isGeneratingAudioBgm, setIsGeneratingAudioBgm] = useState(false);
    const [applyTask, setApplyTask] = useState<AsyncTask | null>(null);
    const lastStatusRef = useRef<string | null>(null);
    const [targetInput, setTargetInput] = useState<string>(String(targetDuration ?? ""));
    const [isSavingTarget, setIsSavingTarget] = useState(false);

    const panelOrderById = useMemo(
        () => new Map(panels.map(panel => [panel.id, panel.order])),
        [panels]
    );

    const audioPlan = useMemo(() => {
        const raw = episode?.audioDirectorPlan;
        if (!raw) return null;
        if (typeof raw === "string") {
            try {
                return JSON.parse(raw) as AudioDirectorPlan;
            } catch {
                return null;
            }
        }
        return raw as AudioDirectorPlan;
    }, [episode?.audioDirectorPlan]);

    const audioSegments = useMemo(() => audioPlan?.segments || [], [audioPlan]);
    const segmentStartPanelIds = useMemo(
        () => Array.from(new Set(audioSegments.map(segment => segment.startPanelId))),
        [audioSegments]
    );

    useEffect(() => {
        setTargetInput(targetDuration ? String(targetDuration) : "");
    }, [targetDuration]);

    const fixedSegmentCount = (typeof audioSegmentStrategy === "object" && audioSegmentStrategy.mode === "fixed")
        ? audioSegmentStrategy.count
        : 3;

    const handleSegmentStrategyChange = (mode: "auto" | "single" | "fixed") => {
        if (mode === "auto" || mode === "single") {
            onAudioSegmentStrategyChange(mode);
        } else {
            onAudioSegmentStrategyChange({ mode: "fixed", count: Math.max(1, fixedSegmentCount || 3) });
        }
    };

    const commitTargetDuration = async (value: number) => {
        if (!onTargetDurationChange || Number.isNaN(value)) return;
        setIsSavingTarget(true);
        try {
            await onTargetDurationChange(value);
            toast.success("目标时长已更新");
        } catch (error) {
            const message = error instanceof Error ? error.message : "更新失败";
            toast.error(`目标时长更新失败: ${message}`);
            setTargetInput(targetDuration ? String(targetDuration) : "");
        } finally {
            setIsSavingTarget(false);
        }
    };

    useEffect(() => {
        if (!isOpen) return;
        let timer: ReturnType<typeof setTimeout> | null = null;
        let stopped = false;
        const fetchTask = async () => {
            try {
                const res = await fetch(`/api/episodes/${episodeId}/tasks?type=AUDIO_DIRECTOR_APPLY`);
                if (!res.ok) return;
                const data = await res.json();
                const task = Array.isArray(data?.tasks) ? data.tasks[0] as AsyncTask : null;
                const previousStatus = lastStatusRef.current;
                setApplyTask(task || null);
                lastStatusRef.current = task?.status || null;
                if (task && (task.status === "SUCCEEDED" || task.status === "FAILED" || task.status === "CANCELLED")) {
                    if (previousStatus && previousStatus !== task.status) {
                        if (task.status === "SUCCEEDED") {
                            const metadata = typeof task.metadata === 'string' ? JSON.parse(task.metadata) : task.metadata;
                            const panelCount = metadata?.panelCount || metadata?.updatedCount;
                            toast.success(panelCount > 0 ? `音频计划应用完成：已更新 ${panelCount} 个分镜` : "音频计划应用完成");
                        } else if (task.status === "FAILED") {
                            toast.error("音频计划应用失败");
                        } else {
                            toast.info("音频计划应用已取消");
                        }
                    }
                    stopped = true;
                    return;
                }
            } catch {
                // ignore polling errors
            } finally {
                if (!stopped) {
                    timer = setTimeout(fetchTask, 5000);
                }
            }
        };
        fetchTask();
        return () => {
            if (timer) clearTimeout(timer);
        };
    }, [isOpen, episodeId, toast]);

    if (!isOpen) return null;

    const handleApplyAudioPlan = async () => {
        setIsApplyingAudioPlan(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/audio-director/apply`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({}),
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.error || "应用失败");
            }
            const data = await res.json().catch(() => ({}));
            if (data?.taskId) {
                toast.success("已提交音频计划应用任务");
                const nextTask: AsyncTask = {
                    id: data.taskId,
                    episodeId,
                    type: "AUDIO_DIRECTOR_APPLY",
                    status: data.status || "PENDING",
                    model: null,
                    progress: 0,
                    error: null,
                    resultUrl: null,
                    metadata: null,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                    panel: null,
                };
                setApplyTask(nextTask);
            } else {
                toast.success("音频计划幐应用至分镜");
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : "应用失败";
            toast.error(`音频计划应用失败: ${message}`);
        } finally {
            setIsApplyingAudioPlan(false);
        }
    };

    const handleGenerateAudioBgm = async () => {
        if (segmentStartPanelIds.length === 0) return;
        setIsGeneratingAudioBgm(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/sound-design/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    panelIds: segmentStartPanelIds,
                    generateBGM: true,
                    generateSFX: false,
                }),
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.error || "生成失败");
            }
            toast.success(`已提交 ${segmentStartPanelIds.length} 个分段的 BGM 生成任务`);
        } catch (error) {
            const message = error instanceof Error ? error.message : "生成失败";
            toast.error(`BGM 生成失败: ${message}`);
        } finally {
            setIsGeneratingAudioBgm(false);
        }
    };

    const handleCancelApplyTask = async () => {
        if (!applyTask?.id) return;
        try {
            const res = await fetch(`/api/episodes/${episodeId}/tasks/${applyTask.id}/cancel`, {
                method: "POST",
            });
            if (res.ok) {
                toast.success("已取消音频计划任务");
            }
        } catch {
            toast.error("取消失败");
        }
    };

    return (
        <div className="fixed inset-0 z-50">
            <div className="absolute inset-0 bg-black/40" onClick={onClose} />
            <div className="absolute right-0 top-0 h-full w-full max-w-[420px] bg-background shadow-xl border-l">
                <Card className="h-full rounded-none border-0">
                    <CardContent className="h-full p-4 flex flex-col">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Wand2 className="h-5 w-5 text-primary" />
                                <h2 className="text-lg font-semibold">导演计划</h2>
                            </div>
                            <Button variant="ghost" size="icon" onClick={onClose}>
                                <XCircle className="h-4 w-4" />
                            </Button>
                        </div>

                        <div className="mt-4 space-y-4 overflow-y-auto pr-1">
                            <div className="rounded-lg border bg-muted/10 p-3 space-y-2">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <div className="text-sm font-medium">时长概览</div>
                                        <div className="text-xs text-muted-foreground">分镜与目标时长</div>
                                    </div>
                                    <div className="text-[11px] text-muted-foreground">
                                        偏差 {targetDuration ? ((currentTotalDuration ?? 0) - targetDuration).toFixed(1) : "-"}s
                                    </div>
                                </div>
                                <div className="flex items-center justify-between text-xs text-muted-foreground">
                                    <span>当前总时长</span>
                                    <span className="font-mono text-foreground">{formatTime(currentTotalDuration || 0)}</span>
                                </div>
                                <div className="flex items-center justify-between text-xs text-muted-foreground">
                                    <span>目标总时长</span>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="number"
                                            min={30}
                                            max={600}
                                            step={1}
                                            className="h-8 w-20 rounded-md border bg-background px-2 text-xs text-foreground"
                                            value={targetInput}
                                            onChange={(e) => setTargetInput(e.target.value)}
                                            onBlur={() => {
                                                const next = Number(targetInput);
                                                if (!Number.isFinite(next)) {
                                                    setTargetInput(targetDuration ? String(targetDuration) : "");
                                                    return;
                                                }
                                                const clamped = Math.min(600, Math.max(30, Math.round(next)));
                                                if (clamped !== next) setTargetInput(String(clamped));
                                                if (clamped !== targetDuration) void commitTargetDuration(clamped);
                                            }}
                                            disabled={!onTargetDurationChange || isSavingTarget}
                                        />
                                        <span>s</span>
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {[60, 180, 300].map((value) => (
                                        <Button
                                            key={value}
                                            size="sm"
                                            variant={targetDuration === value ? "default" : "outline"}
                                            onClick={() => {
                                                setTargetInput(String(value));
                                                if (value !== targetDuration) void commitTargetDuration(value);
                                            }}
                                            disabled={!onTargetDurationChange || isSavingTarget}
                                        >
                                            {value}s
                                        </Button>
                                    ))}
                                </div>
                                <div className="mt-2 text-sm">
                                    {panels.length} 分镜
                                </div>
                            </div>

                            <div className="rounded-lg border bg-muted/10 p-3">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Music2 className="h-4 w-4 text-primary" />
                                        <span className="text-sm font-medium">音频计划</span>
                                    </div>
                                    <span className="text-xs text-muted-foreground">
                                        {audioSegments.length ? `${audioSegments.length} 段` : "未生成"}
                                    </span>
                                </div>
                                <div className="mt-2 flex items-center gap-3 text-[11px] text-muted-foreground">
                                    <div className="flex items-center gap-1">
                                        <span className="inline-block w-10 h-1.5 rounded-full bg-muted overflow-hidden">
                                            <span className="block h-full w-1/2 bg-primary/70" />
                                        </span>
                                        能量
                                    </div>
                                    <div>BPM: 60-140</div>
                                </div>
                                <div className="mt-3 space-y-1.5">
                                    <div className="text-xs font-semibold text-muted-foreground">配乐分段策略</div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button
                                            size="sm"
                                            variant={audioSegmentStrategy === "auto" ? "default" : "outline"}
                                            onClick={() => handleSegmentStrategyChange("auto")}
                                        >
                                            自动分段
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant={audioSegmentStrategy === "single" ? "default" : "outline"}
                                            onClick={() => handleSegmentStrategyChange("single")}
                                        >
                                            整片一首
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant={typeof audioSegmentStrategy === "object" && audioSegmentStrategy.mode === "fixed" ? "default" : "outline"}
                                            onClick={() => handleSegmentStrategyChange("fixed")}
                                        >
                                            固定段数
                                        </Button>
                                        {typeof audioSegmentStrategy === "object" && audioSegmentStrategy.mode === "fixed" && (
                                            <input
                                                type="number"
                                                min={1}
                                                className="h-9 w-20 rounded-md border bg-background px-2 text-xs"
                                                value={fixedSegmentCount}
                                                onChange={(e) => {
                                                    const next = Math.max(1, Math.round(Number(e.target.value) || 1));
                                                    onAudioSegmentStrategyChange({ mode: "fixed", count: next });
                                                }}
                                            />
                                        )}
                                    </div>
                                    <p className="text-[11px] text-muted-foreground">
                                        仅“智能导演 · 仅音频”分析时生效；固定段数会按场景优先切段，不足时均分。
                                    </p>
                                </div>
                                {applyTask && (
                                    <div className="mt-2 flex items-center justify-between rounded-md border bg-background/70 px-2 py-1 text-[11px]">
                                        <span className="text-muted-foreground">
                                            任务状态: {applyTask.status === "PENDING" ? "等待中" : applyTask.status === "RUNNING" ? "处理中" : applyTask.status === "SUCCEEDED" ? "已完成" : applyTask.status === "FAILED" ? "失败" : "已取消"}
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <div className="w-24 h-1.5 rounded-full bg-muted overflow-hidden">
                                                <div
                                                    className="h-full bg-primary/70"
                                                    style={{ width: `${applyTask.progress ?? 0}%` }}
                                                />
                                            </div>
                                            {(applyTask.status === "PENDING" || applyTask.status === "RUNNING") && (
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    className="h-6 px-2 text-[10px]"
                                                    onClick={handleCancelApplyTask}
                                                >
                                                    取消
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                )}
                                {audioSegments.length ? (
                                    <>
                                        <div className="mt-2 space-y-1">
                                            {audioSegments.map(segment => {
                                                const startOrder = panelOrderById.get(segment.startPanelId);
                                                const endOrder = panelOrderById.get(segment.endPanelId);
                                                const rangeLabel = Number.isFinite(startOrder) && Number.isFinite(endOrder)
                                                    ? `#${startOrder} - #${endOrder}`
                                                    : "分镜范围未知";
                                                return (
                                                    <button
                                                        key={segment.segmentId}
                                                        type="button"
                                                        onClick={() => onJumpToPanel?.(segment.startPanelId)}
                                                        className="w-full flex items-center justify-between text-xs bg-background/70 px-2 py-1 rounded-md hover:bg-background"
                                                        title="跳转到分段起点"
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-muted-foreground">{rangeLabel}</span>
                                                            <span>{segment.mood}</span>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-20 h-1.5 rounded-full bg-muted overflow-hidden">
                                                                <div
                                                                    className="h-full bg-primary/70"
                                                                    style={{ width: `${Math.round((segment.energy || 0.6) * 100)}%` }}
                                                                />
                                                            </div>
                                                            <span className="text-muted-foreground">{segment.bpmRange?.[0]}-{segment.bpmRange?.[1]} BPM</span>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        <div className="mt-3 flex items-center gap-2">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={handleApplyAudioPlan}
                                                disabled={isApplyingAudioPlan}
                                            >
                                                {isApplyingAudioPlan ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : null}
                                                重新应用音频计划
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={handleGenerateAudioBgm}
                                                disabled={isGeneratingAudioBgm}
                                            >
                                                {isGeneratingAudioBgm ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : null}
                                                生成分段 BGM
                                            </Button>
                                        </div>
                                    </>
                                ) : (
                                    <div className="text-xs text-muted-foreground mt-2">
                                        先运行“智能导演 · 仅音频”生成分段计划
                                    </div>
                                )}
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
