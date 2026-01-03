"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import { Button, Card, CardContent, useToast } from "@/components/ui";
import { XCircle, Wand2, Music2, Loader2 } from "lucide-react";
import type { Panel, Project } from "@/types/project";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";
import type { AsyncTask } from "@/types/task";

interface PlanDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    projectId: string;
    project?: Project | null;
    panels: Panel[];
    currentTotalDuration?: number | null;
    targetDuration?: number | null;
    onJumpToPanel?: (panelId: string) => void;
}

export function PlanDrawer({
    isOpen,
    onClose,
    projectId,
    project,
    panels,
    currentTotalDuration,
    targetDuration,
    onJumpToPanel,
}: PlanDrawerProps) {
    const toast = useToast();
    const [isApplyingAudioPlan, setIsApplyingAudioPlan] = useState(false);
    const [isGeneratingAudioBgm, setIsGeneratingAudioBgm] = useState(false);
    const [applyTask, setApplyTask] = useState<AsyncTask | null>(null);
    const lastStatusRef = useRef<string | null>(null);

    const panelOrderById = useMemo(
        () => new Map(panels.map(panel => [panel.id, panel.order])),
        [panels]
    );

    const audioPlan = useMemo(() => {
        const raw = project?.audioDirectorPlan;
        if (!raw) return null;
        if (typeof raw === "string") {
            try {
                return JSON.parse(raw) as AudioDirectorPlan;
            } catch {
                return null;
            }
        }
        return raw as AudioDirectorPlan;
    }, [project?.audioDirectorPlan]);

    const audioSegments = audioPlan?.segments || [];
    const segmentStartPanelIds = useMemo(
        () => Array.from(new Set(audioSegments.map(segment => segment.startPanelId))),
        [audioSegments]
    );

    useEffect(() => {
        if (!isOpen) return;
        let timer: ReturnType<typeof setTimeout> | null = null;
        let stopped = false;
        const fetchTask = async () => {
            try {
                const res = await fetch(`/api/projects/${projectId}/tasks?type=AUDIO_DIRECTOR_APPLY`);
                if (!res.ok) return;
                const data = await res.json();
                const task = Array.isArray(data?.tasks) ? data.tasks[0] as AsyncTask : null;
                const previousStatus = lastStatusRef.current;
                setApplyTask(task || null);
                lastStatusRef.current = task?.status || null;
                if (task && (task.status === "SUCCEEDED" || task.status === "FAILED" || task.status === "CANCELLED")) {
                    if (previousStatus && previousStatus !== task.status) {
                        if (task.status === "SUCCEEDED") {
                            toast.success("音频计划应用完成");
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
    }, [isOpen, projectId]);

    if (!isOpen) return null;

    const handleApplyAudioPlan = async () => {
        setIsApplyingAudioPlan(true);
        try {
            const res = await fetch(`/api/projects/${projectId}/audio-director/apply`, {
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
                    projectId,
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
                toast.success("音频计划已应用");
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
            const res = await fetch(`/api/projects/${projectId}/sound-design/generate`, {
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
            toast.success("已提交分段 BGM 生成任务");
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
            const res = await fetch(`/api/projects/${projectId}/tasks/${applyTask.id}/cancel`, {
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
                            <div className="rounded-lg border bg-muted/10 p-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs text-muted-foreground">时长概览</span>
                                    <span className="text-xs text-muted-foreground">
                                        {currentTotalDuration ? `${currentTotalDuration.toFixed(1)}s` : "-"}
                                        {targetDuration ? ` / ${targetDuration}s` : ""}
                                    </span>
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
