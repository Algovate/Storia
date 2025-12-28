import { useState, useEffect, useCallback, useMemo } from "react";
import type { AsyncTask, TaskStats } from "@/types/task";

interface UseTaskQueueProps {
    projectId: string;
    pollInterval?: number;
    onTaskComplete?: (task: AsyncTask) => void;
    lastUpdate?: number;
}

export function useTaskQueue({ projectId, pollInterval = 5000, onTaskComplete, lastUpdate }: UseTaskQueueProps) {
    const [tasks, setTasks] = useState<AsyncTask[]>([]);
    const [stats, setStats] = useState<TaskStats | null>(null);
    const [isPolling, setIsPolling] = useState(false);
    const [lastPolled, setLastPolled] = useState<Date | null>(null);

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
                    if (onTaskComplete && data.results && freshTasks) {
                        for (const result of data.results) {
                            if (result.status === "SUCCEEDED") {
                                const completedTask = freshTasks.find(t => t.id === result.taskId);
                                if (completedTask) {
                                    onTaskComplete(completedTask);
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
    }, [projectId, fetchTasks, onTaskComplete]);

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

    // Auto-poll when there are running tasks
    useEffect(() => {
        const hasRunningTasks = tasks.some(t => t.status === "PENDING" || t.status === "RUNNING");
        if (!hasRunningTasks) return;

        const interval = setInterval(pollTasks, pollInterval);
        return () => clearInterval(interval);
    }, [tasks, pollTasks, pollInterval]);

    const activeTasks = useMemo(() =>
        tasks.filter(t => t.status === "PENDING" || t.status === "RUNNING"),
        [tasks]);

    return {
        tasks,
        stats,
        isPolling,
        lastPolled,
        pollTasks,
        activeTasks
    };
}
