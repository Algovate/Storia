import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import type { AsyncTask, TaskStats } from "@/types/task";
import { useSocket } from "./useSocket";
import type { TaskUpdatePayload } from "@/types/socket";

interface UseTaskQueueProps {
    projectId: string;
    pollInterval?: number; // Fallback polling interval (default 30s when WebSocket active, 5s when disconnected)
    onTaskComplete?: (task: AsyncTask) => void;
    lastUpdate?: number;
}

export function useTaskQueue({ projectId, pollInterval = 5000, onTaskComplete, lastUpdate }: UseTaskQueueProps) {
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
            const res = await fetch(`/api/projects/${projectId}/tasks`);
            if (res.ok) {
                const data = await res.json();
                setTasks(data.tasks || []);
                setStats(data.stats || null);
                return data.tasks as AsyncTask[];
            }
        } catch (error) {
            console.error("Failed to fetch tasks:", error);
        }
        return null;
    }, [projectId]);

    const pollTasks = useCallback(async () => {
        setIsPolling(true);
        try {
            const res = await fetch(`/api/projects/${projectId}/tasks`, { method: "POST" });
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
            setIsPolling(false);
        }
    }, [projectId, fetchTasks]);

    // WebSocket handlers for real-time updates
    const handleTaskUpdate = useCallback((payload: TaskUpdatePayload) => {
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
    }, []);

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

    // Initialize WebSocket connection
    const { isConnected } = useSocket({
        projectId,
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

        // When WebSocket is connected, reduce polling frequency significantly
        // Still need some polling for external API task status updates
        const effectivePollInterval = isConnected ? Math.max(pollInterval * 6, 30000) : pollInterval;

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
        activeTasks,
        isSocketConnected: isConnected, // Expose WebSocket connection status
    };
}
