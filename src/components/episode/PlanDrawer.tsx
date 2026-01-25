"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import { Button, Card, CardContent, useToast } from "@/components/ui";
import { Wand2, XCircle } from "lucide-react";
import type { Episode, Panel } from "@/types/episode";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";
import type { AsyncTask } from "@/types/task";
import type { AudioSegmentStrategy } from "@/hooks/panels/useVideoConfig";
import { DurationOverviewCard, AudioPlanCard, ScriptCoverageCard } from "./plan-drawer";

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
    onInsertPanel: (action: string, insertAfterId?: string) => Promise<void>;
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
    onInsertPanel,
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
                toast.success("音频计划已应用至分镜");
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : "应用失败";
            toast.error(`音频计划应用失败：${message}`);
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
            toast.success(`已提交 ${segmentStartPanelIds.length} 个分段的背景音乐生成任务`);
        } catch (error) {
            const message = error instanceof Error ? error.message : "生成失败";
            toast.error(`背景音乐生成失败：${message}`);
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
                            {/* Duration Overview */}
                            <DurationOverviewCard
                                panelsCount={panels.length}
                                currentTotalDuration={currentTotalDuration}
                                targetDuration={targetDuration}
                                onTargetDurationChange={onTargetDurationChange}
                            />

                            {/* Audio Plan */}
                            <AudioPlanCard
                                audioSegments={audioSegments}
                                audioSegmentStrategy={audioSegmentStrategy}
                                onAudioSegmentStrategyChange={onAudioSegmentStrategyChange}
                                applyTask={applyTask}
                                isApplyingAudioPlan={isApplyingAudioPlan}
                                isGeneratingAudioBgm={isGeneratingAudioBgm}
                                onApplyAudioPlan={handleApplyAudioPlan}
                                onGenerateAudioBgm={handleGenerateAudioBgm}
                                onCancelApplyTask={handleCancelApplyTask}
                                onJumpToPanel={onJumpToPanel}
                                panelOrderById={panelOrderById}
                            />

                            {/* Script Coverage Check */}
                            <ScriptCoverageCard
                                episodeId={episodeId}
                                panels={panels}
                                onInsertPanel={onInsertPanel}
                            />
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
