import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import type { AsyncTask, TaskStats } from "@/types/task";
export type { AsyncTask, TaskStats };
export type TaskQueueStats = TaskStats;
import { useSocket } from "./useSocket";
import type { TaskUpdatePayload } from "@/types/socket";
import { apiGet, apiPost } from "@/lib/utils/apiClient";

interface UseTaskQueueProps {
    episodeId: string;
    pollInterval?: number; // Fallback polling interval (default 30s when WebSocket active, 5s when disconnected)
    onTaskComplete?: (task: AsyncTask) => void;
    lastUpdate?: number;
}

export function useTaskQueue({ episodeId, pollInterval = 5000, onTaskComplete, lastUpdate }: UseTaskQueueProps) {
    const [tasks, setTasks] = useState<AsyncTask[]>([]);
    const [stats, setStats] = useState<TaskStats | null>(null);
    const [isPolling, setIsPolling] = useState(false);
    const [lastPolled, setLastPolled] = useState<Date | null>(null);

    // Store onTaskComplete in ref to avoid re-renders
    const onTaskCompleteRef = useRef(onTaskComplete);
    useEffect(() => {
        onTaskCompleteRef.current = onTaskComplete;
    }, [onTaskComplete]);

    const fetchTasks = useCallback(async () => {
        try {
            // Add timeout to prevent hanging requests
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

            const result = await apiGet<{ tasks: AsyncTask[]; stats: TaskStats | null }>(
                `/api/episodes/${episodeId}/tasks`,
                { signal: controller.signal, headers: { "Cache-Control": "no-store" } }
            );

            clearTimeout(timeoutId);

            if (result.success && result.data) {
                const data = result.data;
                const fetchedTasks = data.tasks || [];
                setStats(data.stats || null);

                // Smart merge: prevent overwriting terminal states (SUCCEEDED/FAILED) with transient ones (RUNNING)
                // due to race conditions between socket updates and fetch latency
                setTasks(currentTasks => {
                    const taskMap = new Map(currentTasks.map(t => [t.id, t]));
                    return fetchedTasks.map((fetched: AsyncTask) => {
                        const current = taskMap.get(fetched.id);
                        // If current local state is terminal (SUCCEEDED/FAILED) and fetched is not, keep local
                        if (current &&
                            (current.status === "SUCCEEDED" || current.status === "FAILED" || current.status === "CANCELLED") &&
                            fetched.status === "RUNNING") {
                            return current;
                        }
                        return fetched;
                    });
                });

                return fetchedTasks as AsyncTask[];
            }
        } catch (error) {
            // Silently handle errors - they're expected in network scenarios
            if (error instanceof Error && error.name !== 'AbortError') {
                console.warn("Failed to fetch tasks (will retry):", error.message);
            }
        }
        return null;
    }, [episodeId]);

    const isPollingRef = useRef(false);

    const pollTasks = useCallback(async () => {
        if (isPollingRef.current) return;

        isPollingRef.current = true;
        setIsPolling(true);

        try {
            // Add timeout to prevent hanging requests
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

            const result = await apiPost<{ updated: number; results?: Array<{ taskId: string; status: string }> }>(
                `/api/episodes/${episodeId}/tasks`,
                {},
                { signal: controller.signal }
            );

            clearTimeout(timeoutId);

            if (result.success && result.data) {
                const data = result.data;
                if (data.updated > 0) {
                    const freshTasks = await fetchTasks();
                    if (onTaskCompleteRef.current && data.results && freshTasks) {
                        for (const result of data.results) {
                            if (result.status === "SUCCEEDED") {
                                const completedTask = freshTasks.find(t => t.id === result.taskId);
                                if (completedTask) {
                                    onTaskCompleteRef.current(completedTask);
                                }
                            }
                        }
                    }
                }
            }
            setLastPolled(new Date());
        } catch (error) {
            // Silently handle errors - they're expected in polling scenarios
            // Only log non-abort errors to avoid spam
            if (error instanceof Error && error.name !== 'AbortError') {
                console.warn("Task polling failed (will retry):", error.message);
            }
            // Don't update lastPolled on error to allow faster retry
        } finally {
            isPollingRef.current = false;
            setIsPolling(false);
        }
    }, [episodeId, fetchTasks]);

    // Track existing task IDs to detect new ones without adding 'tasks' to dependency array
    const taskIdsRef = useRef<Set<string>>(new Set());
    useEffect(() => {
        taskIdsRef.current = new Set(tasks.map(t => t.id));
    }, [tasks]);

    const handleTaskComplete = useCallback((payload: TaskUpdatePayload) => {
        // Fetch fresh task data to ensure we have complete info
        fetchTasks().then(freshTasks => {
            if (onTaskCompleteRef.current && freshTasks) {
                const completedTask = freshTasks.find(t => t.id === payload.taskId);
                if (completedTask) {
                    onTaskCompleteRef.current(completedTask);
                }
            }
        });
    }, [fetchTasks]);

    // WebSocket handlers for real-time updates
    const handleTaskUpdate = useCallback((payload: TaskUpdatePayload) => {
        const isTerminal =
            payload.status === "SUCCEEDED" ||
            payload.status === "FAILED" ||
            payload.status === "CANCELLED";

        // If we receive an update for a task we don't have, fetch all tasks
        // This ensures new tasks (like Redraw) appear immediately
        if (!taskIdsRef.current.has(payload.taskId)) {
            fetchTasks().then(freshTasks => {
                if (!isTerminal || !onTaskCompleteRef.current || !freshTasks) return;
                const completedTask = freshTasks.find(t => t.id === payload.taskId);
                if (completedTask) {
                    onTaskCompleteRef.current(completedTask);
                }
            });
            return;
        }

        // Update task in state
        setTasks(prev => prev.map(task =>
            task.id === payload.taskId
                ? {
                    ...task,
                    status: payload.status as AsyncTask["status"],
                    progress: payload.progress ?? task.progress ?? null,
                    resultUrl: payload.resultUrl ?? task.resultUrl,
                    error: payload.error ?? task.error,
                }
                : task
        ));
        setLastPolled(new Date());

        if (isTerminal) {
            handleTaskComplete(payload);
        }
    }, [fetchTasks, handleTaskComplete]);

    // Initialize WebSocket connection
    const { isConnected } = useSocket({
        episodeId,
        onTaskUpdate: handleTaskUpdate,
        onTaskComplete: handleTaskComplete,
        enabled: true,
    });

    // Initial fetch
    useEffect(() => {
        fetchTasks();
    }, [fetchTasks]);

    // External refresh trigger
    useEffect(() => {
        if (lastUpdate) {
            fetchTasks();
        }
    }, [lastUpdate, fetchTasks]);

    // Fallback polling only when WebSocket is disconnected
    useEffect(() => {
        if (isConnected) return;
        const hasRunningTasks = tasks.some(t => t.status === "PENDING" || t.status === "RUNNING");
        if (!hasRunningTasks) return;

        const hasManyPendingTasks = tasks.filter(t => t.status === "PENDING").length > 5;
        const hasRunningVideoTasks = tasks.some(t =>
            (t.status === "PENDING" || t.status === "RUNNING") &&
            t.type === "VIDEO_GENERATION"
        );

        // More frequent polling for video tasks (10s) to show progress updates
        const effectivePollInterval = hasManyPendingTasks
            ? 5000
            : hasRunningVideoTasks
                ? 10000
                : pollInterval;

        const interval = setInterval(pollTasks, effectivePollInterval);
        return () => clearInterval(interval);
    }, [tasks, pollTasks, pollInterval, isConnected]);

    const activeTasks = useMemo(() =>
        tasks.filter(t => t.status === "PENDING" || t.status === "RUNNING"),
        [tasks]);

    return {
        tasks,
        stats,
        isPolling,
        lastPolled,
        pollTasks,
        fetchTasks, // Expose fetchTasks for manual refresh
        activeTasks,
        isSocketConnected: isConnected, // Expose WebSocket connection status
    };
}
