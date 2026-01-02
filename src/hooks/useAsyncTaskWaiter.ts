import { useCallback, useRef } from "react";
import { useSocket } from "@/hooks/useSocket";
import type { TaskUpdatePayload } from "@/types/socket";

interface PendingTask<T> {
    taskId: string;
    resolve: (result: T) => void;
    reject: (error: Error) => void;
}

interface UseAsyncTaskWaiterOptions<T> {
    projectId: string;
    /** Transform the payload into the desired return type. Default: returns void */
    resolveResult?: (payload: TaskUpdatePayload) => T;
    /** Timeout in ms. Default: 120000 (2 minutes) */
    timeoutMs?: number;
    /** Whether to enable WebSocket connection. Default: true */
    enabled?: boolean;
}

/**
 * Shared hook for waiting on async task completion via WebSocket
 * with timeout fallback.
 * 
 * Usage:
 * - useAsyncTaskWaiter({ projectId }) - returns void on success
 * - useAsyncTaskWaiter({ projectId, resolveResult: (p) => p.resultUrl }) - returns resultUrl
 * - useAsyncTaskWaiter({ projectId, resolveResult: (p) => p }) - returns full payload
 */
export function useAsyncTaskWaiter<T = void>(options: UseAsyncTaskWaiterOptions<T>) {
    const { projectId, resolveResult, timeoutMs = 120000, enabled = true } = options;

    const pendingTasksRef = useRef<Map<string, PendingTask<T>>>(new Map());

    // WebSocket handler for task completion
    const handleTaskComplete = useCallback((payload: TaskUpdatePayload) => {
        const pendingTask = pendingTasksRef.current.get(payload.taskId);
        if (!pendingTask) return;

        pendingTasksRef.current.delete(payload.taskId);

        if (payload.status === "SUCCEEDED") {
            const result = resolveResult
                ? resolveResult(payload)
                : (undefined as unknown as T);
            pendingTask.resolve(result);
        } else if (payload.status === "FAILED") {
            pendingTask.reject(new Error(payload.error || "任务失败"));
        }
    }, [resolveResult]);

    // Connect to WebSocket for real-time task updates
    useSocket({
        projectId,
        onTaskComplete: handleTaskComplete,
        enabled,
    });

    /**
     * Wait for a task to complete via WebSocket with timeout fallback.
     * Automatically triggers task processing via POST.
     */
    const waitForTask = useCallback((taskId: string): Promise<T> => {
        return new Promise((resolve, reject) => {
            // Trigger task processing once
            fetch(`/api/projects/${projectId}/tasks`, { method: "POST" }).catch(() => { });

            // Set timeout for fallback check
            const timeout = setTimeout(() => {
                if (pendingTasksRef.current.has(taskId)) {
                    pendingTasksRef.current.delete(taskId);
                    // On timeout, do one final check via HTTP
                    fetch(`/api/projects/${projectId}/tasks`)
                        .then(res => res.json())
                        .then(({ tasks }) => {
                            const task = tasks?.find((t: { id: string }) => t.id === taskId);
                            if (task?.status === "SUCCEEDED") {
                                const payload: TaskUpdatePayload = {
                                    taskId: task.id,
                                    projectId,
                                    panelId: task.panelId ?? null,
                                    status: task.status,
                                    progress: task.progress ?? undefined,
                                    resultUrl: task.resultUrl ?? undefined,
                                    error: task.error ?? undefined,
                                    metadata: task.metadata,
                                };
                                const result = resolveResult
                                    ? resolveResult(payload)
                                    : (undefined as unknown as T);
                                resolve(result);
                            } else if (task?.status === "FAILED") {
                                reject(new Error(task.error || "任务失败"));
                            } else {
                                reject(new Error("任务超时"));
                            }
                        })
                        .catch(() => reject(new Error("任务超时")));
                }
            }, timeoutMs);

            const wrappedResolve = (result: T) => {
                clearTimeout(timeout);
                resolve(result);
            };

            const wrappedReject = (err: Error) => {
                clearTimeout(timeout);
                reject(err);
            };

            pendingTasksRef.current.set(taskId, {
                taskId,
                resolve: wrappedResolve,
                reject: wrappedReject,
            });
        });
    }, [projectId, timeoutMs, resolveResult]);

    return { waitForTask, handleTaskComplete };
}
