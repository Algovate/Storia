"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useToast } from "@/components/ui";
import { apiGet, apiPost } from "@/lib/utils/apiClient";

export type ProductionStep = "parse" | "panels" | "audio" | "video";

export interface EpisodeProductionStatus {
    episodeId: string;
    episodeName: string;
    status: "pending" | "processing" | "completed" | "failed" | "skipped";
    progress: number;
    currentStep?: ProductionStep;
    error?: string;
    tasks: Array<{
        taskId: string;
        step: ProductionStep;
        status: string;
        error?: string;
    }>;
}

interface BatchProductionSummary {
    total: number;
    completed: number;
    failed: number;
    pending: number;
    progress: number;
}

interface UseSeriesBatchProductionOptions {
    seriesId: string;
    pollInterval?: number; // ms
}

export function useSeriesBatchProduction({ seriesId, pollInterval = 3000 }: UseSeriesBatchProductionOptions) {
    const toast = useToast();
    const toastRef = useRef(toast);

    const [isRunning, setIsRunning] = useState(false);
    const [batchId, setBatchId] = useState<string | null>(null);
    const [episodeStatuses, setEpisodeStatuses] = useState<Map<string, EpisodeProductionStatus>>(new Map());
    const [summary, setSummary] = useState<BatchProductionSummary | null>(null);

    const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    // Poll for batch status
    const pollBatchStatus = useCallback(async () => {
        if (!batchId) return;

        try {
            const result = await apiGet<{
                episodes: Array<{
                    episodeId: string;
                    episodeName: string;
                    tasks: Array<{
                        taskId: string;
                        type: string;
                        status: string;
                        error?: string;
                    }>;
                }>;
                summary: {
                    pending: number;
                    failed: number;
                    completed: number;
                };
            }>(`/api/series/${seriesId}/episodes/batch-generate?batchId=${batchId}`);

            if (!result.success || !result.data) return;

            const data = result.data;

            // Update episode statuses
            const newStatuses = new Map<string, EpisodeProductionStatus>();
            for (const ep of data.episodes) {
                const allCompleted = ep.tasks.every((t: { status: string }) => t.status === "SUCCEEDED");
                const hasFailed = ep.tasks.some((t: { status: string }) => t.status === "FAILED");
                const hasProcessing = ep.tasks.some((t: { status: string }) => t.status === "RUNNING");

                let status: EpisodeProductionStatus["status"] = "pending";
                if (allCompleted) status = "completed";
                else if (hasFailed) status = "failed";
                else if (hasProcessing) status = "processing";

                const completedCount = ep.tasks.filter((t: { status: string }) => t.status === "SUCCEEDED").length;
                const progress = ep.tasks.length > 0 ? Math.round((completedCount / ep.tasks.length) * 100) : 0;

                const failedTask = ep.tasks.find((t: { status: string }) => t.status === "FAILED");

                newStatuses.set(ep.episodeId, {
                    episodeId: ep.episodeId,
                    episodeName: ep.episodeName,
                    status,
                    progress,
                    tasks: ep.tasks.map((t: { taskId: string; type: string; status: string; error?: string }) => ({
                        taskId: t.taskId,
                        step: mapTaskTypeToStep(t.type),
                        status: t.status,
                        error: t.error,
                    })),
                    error: failedTask?.error,
                });
            }
            setEpisodeStatuses(newStatuses);
            
            // Compute missing fields for BatchProductionSummary
            const total = data.summary.completed + data.summary.failed + data.summary.pending;
            const progress = total > 0 ? Math.round((data.summary.completed / total) * 100) : 0;
            
            setSummary({
                total,
                completed: data.summary.completed,
                failed: data.summary.failed,
                pending: data.summary.pending,
                progress,
            });

            // Stop polling if all done
            if (data.summary.pending === 0) {
                setIsRunning(false);
                if (pollIntervalRef.current) {
                    clearInterval(pollIntervalRef.current);
                    pollIntervalRef.current = null;
                }

                if (data.summary.failed > 0) {
                    toastRef.current.warning(`批量生产完成，${data.summary.failed} 个任务失败`);
                } else {
                    toastRef.current.success(`批量生产完成，共 ${data.summary.completed} 个任务`);
                }
            }
        } catch (error) {
            console.error("Failed to poll batch status:", error);
        }
    }, [batchId, seriesId]);

    // Start polling when batchId changes
    useEffect(() => {
        if (batchId && isRunning) {
            pollIntervalRef.current = setInterval(pollBatchStatus, pollInterval);
            return () => {
                if (pollIntervalRef.current) {
                    clearInterval(pollIntervalRef.current);
                }
            };
        }
    }, [batchId, isRunning, pollBatchStatus, pollInterval]);

    // Start batch production
    const startBatchProduction = useCallback(async (
        episodeIds: string[],
        steps: ProductionStep[],
        options?: { parallel?: boolean }
    ): Promise<boolean> => {
        if (episodeIds.length === 0 || steps.length === 0) {
            toastRef.current.error("请选择要生产的剧集和步骤");
            return false;
        }

        setIsRunning(true);

        try {
            const result = await apiPost<{
                batchId: string;
                episodes: Array<{
                    episodeId: string;
                    episodeName: string;
                    tasks: Array<{
                        taskId: string;
                        step: ProductionStep;
                        status: string;
                    }>;
                }>;
                summary: {
                    episodeCount: number;
                    totalTasks: number;
                };
            }>(
                `/api/series/${seriesId}/episodes/batch-generate`,
                {
                    episodeIds,
                    steps,
                    parallel: options?.parallel ?? true,
                }
            );

            if (!result.success || !result.data) {
                throw new Error(result.error || "批量生产启动失败");
            }

            const data = result.data;
            setBatchId(data.batchId);

            // Initialize episode statuses
            const initialStatuses = new Map<string, EpisodeProductionStatus>();
            for (const ep of data.episodes) {
                initialStatuses.set(ep.episodeId, {
                    episodeId: ep.episodeId,
                    episodeName: ep.episodeName,
                    status: "pending",
                    progress: 0,
                    tasks: ep.tasks.map((t: { taskId: string; step: ProductionStep; status: string }) => ({
                        taskId: t.taskId,
                        step: t.step,
                        status: t.status,
                    })),
                });
            }
            setEpisodeStatuses(initialStatuses);

            setSummary({
                total: data.summary.totalTasks,
                completed: 0,
                failed: 0,
                pending: data.summary.totalTasks,
                progress: 0,
            });

            toastRef.current.info(`已启动 ${data.summary.episodeCount} 个剧集的批量生产`);
            return true;
        } catch (error) {
            setIsRunning(false);
            toastRef.current.error(error instanceof Error ? error.message : "批量生产启动失败");
            return false;
        }
    }, [seriesId]);

    // Stop batch production (cancel remaining tasks)
    const stopBatchProduction = useCallback(async () => {
        setIsRunning(false);
        if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = null;
        }
        setBatchId(null);
        setEpisodeStatuses(new Map());
        setSummary(null);
        toastRef.current.info("批量生产已停止");
    }, []);

    // Retry failed episodes
    const retryFailed = useCallback(async () => {
        const failedEpisodes = Array.from(episodeStatuses.values())
            .filter(ep => ep.status === "failed")
            .map(ep => ep.episodeId);

        if (failedEpisodes.length === 0) {
            toastRef.current.info("没有失败的任务需要重试");
            return;
        }

        // Get the steps from summary
        const steps: ProductionStep[] = [];
        for (const ep of episodeStatuses.values()) {
            for (const task of ep.tasks) {
                if (!steps.includes(task.step)) {
                    steps.push(task.step);
                }
            }
        }

        await startBatchProduction(failedEpisodes, steps);
    }, [episodeStatuses, startBatchProduction]);

    return {
        isRunning,
        batchId,
        episodeStatuses: Array.from(episodeStatuses.values()),
        summary,
        startBatchProduction,
        stopBatchProduction,
        retryFailed,
        pollBatchStatus,
    };
}

function mapTaskTypeToStep(taskType: string): ProductionStep {
    switch (taskType) {
        case "STORY_PARSING":
            return "parse";
        case "PANEL_GENERATION":
            return "panels";
        case "AUDIO_GENERATION":
            return "audio";
        case "VIDEO_GENERATION":
            return "video";
        default:
            return "parse";
    }
}
