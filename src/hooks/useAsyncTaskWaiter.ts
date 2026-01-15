import { useCallback, useRef } from "react";
import { useSocket } from "@/hooks/useSocket";
import type { TaskUpdatePayload } from "@/types/socket";

interface PendingTask<T> {
    taskId: string;
    resolve: (result: T) => void;
    reject: (error: Error) => void;
}

interface UseAsyncTaskWaiterOptions<T> {
    episodeId: string;
    /** Transform the payload into the desired return type. Default: returns void */
    resolveResult?: (payload: TaskUpdatePayload) => T;
    /** Timeout in ms. Default: 180000 (3 minutes) */
    timeoutMs?: number;
    /** Whether to enable WebSocket connection. Default: true */
    enabled?: boolean;
    /** Task type for better error messages. Optional */
    taskType?: string;
}

/**
 * Shared hook for waiting on async task completion via WebSocket
 * with timeout fallback.
 * 
 * Usage:
 * - useAsyncTaskWaiter({ episodeId }) - returns void on success
 * - useAsyncTaskWaiter({ episodeId, resolveResult: (p) => p.resultUrl }) - returns resultUrl
 * - useAsyncTaskWaiter({ episodeId, resolveResult: (p) => p }) - returns full payload
 */
export function useAsyncTaskWaiter<T = void>(options: UseAsyncTaskWaiterOptions<T>) {
    const { episodeId, resolveResult, timeoutMs = 180000, enabled = true, taskType } = options;

    const pendingTasksRef = useRef<Map<string, PendingTask<T>>>(new Map());

    // WebSocket handler for task completion (accept both update and complete events)
    const handleTaskEvent = useCallback((payload: TaskUpdatePayload) => {
        const pendingTask = pendingTasksRef.current.get(payload.taskId);
        if (!pendingTask) return;
        if (
            payload.status !== "SUCCEEDED" &&
            payload.status !== "FAILED" &&
            payload.status !== "CANCELLED"
        ) {
            return;
        }

        pendingTasksRef.current.delete(payload.taskId);

        if (payload.status === "SUCCEEDED") {
            const result = resolveResult
                ? resolveResult(payload)
                : (undefined as unknown as T);
            pendingTask.resolve(result);
        } else {
            const message = payload.status === "CANCELLED"
                ? "任务已取消"
                : (payload.error || "任务失败");
            pendingTask.reject(new Error(message));
        }
    }, [resolveResult]);

    // Connect to WebSocket for real-time task updates
    useSocket({
        episodeId,
        onTaskUpdate: handleTaskEvent,
        onTaskComplete: handleTaskEvent,
        enabled,
    });

    /**
     * Wait for a task to complete via WebSocket with timeout fallback.
     * Automatically triggers task processing via POST.
     */
    const waitForTask = useCallback((taskId: string): Promise<T> => {
        return new Promise((resolve, reject) => {
            // Trigger task processing once
            fetch(`/api/episodes/${episodeId}/tasks`, { method: "POST" }).catch(() => { });

            // Set timeout for fallback check
            const timeout = setTimeout(() => {
                if (pendingTasksRef.current.has(taskId)) {
                    pendingTasksRef.current.delete(taskId);
                    // On timeout, do one final check via HTTP
                    fetch(`/api/episodes/${episodeId}/tasks`)
                        .then(res => res.json())
                        .then(({ tasks }) => {
                            const task = tasks?.find((t: { id: string }) => t.id === taskId);
                            if (task?.status === "SUCCEEDED") {
                                const payload: TaskUpdatePayload = {
                                    taskId: task.id,
                                    episodeId,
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
                            } else if (task?.status === "CANCELLED") {
                                reject(new Error("任务已取消"));
                            } else {
                                const timeoutMsg = taskType
                                    ? `${taskType}超时 (${Math.round(timeoutMs / 1000)}秒)。任务可能仍在后台运行，请稍后刷新页面查看结果。`
                                    : `任务超时 (${Math.round(timeoutMs / 1000)}秒)。请稍后刷新页面查看结果。`;
                                reject(new Error(timeoutMsg));
                            }
                        })
                        .catch(() => {
                            const timeoutMsg = taskType
                                ? `${taskType}超时 (${Math.round(timeoutMs / 1000)}秒)。任务可能仍在后台运行，请稍后刷新页面查看结果。`
                                : `任务超时 (${Math.round(timeoutMs / 1000)}秒)。请稍后刷新页面查看结果。`;
                            reject(new Error(timeoutMsg));
                        });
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
    }, [episodeId, timeoutMs, resolveResult, taskType]);

    return { waitForTask, handleTaskComplete: handleTaskEvent };
}
