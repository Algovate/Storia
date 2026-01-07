import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import type { AsyncTask, TaskStats } from "@/types/task";
import { useSocket } from "./useSocket";
import type { TaskUpdatePayload } from "@/types/socket";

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
            const res = await fetch(`/api/episodes/${episodeId}/tasks`);
            if (res.ok) {
                const data = await res.json();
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
            console.error("Failed to fetch tasks:", error);
        }
        return null;
    }, [episodeId]);

    const isPollingRef = useRef(false);

    const pollTasks = useCallback(async () => {
        if (isPollingRef.current) return;

        isPollingRef.current = true;
        setIsPolling(true);

        try {
            const res = await fetch(`/api/episodes/${episodeId}/tasks`, { method: "POST" });
            if (res.ok) {
                const data = await res.json();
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
            console.error("Failed to poll tasks:", error);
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

    const isTerminalStatus = (status: string) =>
        status === "SUCCEEDED" || status === "FAILED" || status === "CANCELLED";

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
        const isTerminal = isTerminalStatus(payload.status);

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

    // Fallback polling when WebSocket is disconnected or for external API tasks
    // Use longer interval when WebSocket is connected (30s), shorter when disconnected (5s)
    useEffect(() => {
        const hasRunningTasks = tasks.some(t => t.status === "PENDING" || t.status === "RUNNING");
        if (!hasRunningTasks) return;

        // When WebSocket is connected, reduce polling frequency but not too much
        // For video generation tasks, we need more frequent polling to show progress
        // Still need some polling for external API task status updates
        // But if there are many PENDING tasks, poll more frequently to start them quickly
        const hasManyPendingTasks = tasks.filter(t => t.status === "PENDING").length > 5;
        const hasRunningVideoTasks = tasks.some(t =>
            (t.status === "PENDING" || t.status === "RUNNING") &&
            t.type === "VIDEO_GENERATION"
        );

        // More frequent polling for video tasks (10s) to show progress updates
        const effectivePollInterval = isConnected
            ? (hasManyPendingTasks ? 5000 : hasRunningVideoTasks ? 10000 : Math.max(pollInterval * 6, 30000))  // Poll every 10s for video tasks, 30s otherwise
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
