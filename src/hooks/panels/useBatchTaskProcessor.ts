import { useCallback, useRef, useEffect } from "react";
import { useAsyncTaskWaiter } from "@/hooks/useAsyncTaskWaiter";
import type { TaskUpdatePayload } from "@/types/socket";

// =============================================================================
// Types
// =============================================================================

export interface TaskInfo {
    id: string;
    panelId: string;
}

export interface TaskResult<T = unknown> {
    taskId: string;
    panelId: string;
    status: 'SUCCEEDED' | 'FAILED' | 'TIMEOUT';
    result?: T;
    error?: string;
}

export interface ProcessTasksOptions<T> {
    /**
     * Called after each task completes (success or failure)
     */
    onProgress?: (current: number, total: number) => void;
    /**
     * Called when a task succeeds
     */
    onSuccess?: (panelId: string, result: TaskUpdatePayload) => void;
    /**
     * Called when a task fails
     */
    onFailure?: (panelId: string, error: string) => void;
    /**
     * Transform the result before returning
     */
    transformResult?: (payload: TaskUpdatePayload) => T;
}

export interface UseBatchTaskProcessorProps {
    episodeId: string;
    timeoutMs?: number;
}

// =============================================================================
// Hook
// =============================================================================

/**
 * Generic batch task processor hook
 * 
 * Provides a unified way to process multiple async tasks in parallel,
 * with progress tracking and result transformation.
 * 
 * @example
 * ```typescript
 * const { processTasks } = useBatchTaskProcessor({ projectId });
 * 
 * const results = await processTasks(data.tasks, {
 *   onProgress: (current, total) => setProgress({ current, total }),
 *   onSuccess: (panelId, result) => {
 *     setPanels(prev => prev.map(p => 
 *       p.id === panelId ? { ...p, videoUrl: result.resultUrl } : p
 *     ));
 *   },
 * });
 * ```
 */
export function useBatchTaskProcessor<T = TaskUpdatePayload>({
    episodeId,
    timeoutMs = 240000,
}: UseBatchTaskProcessorProps) {
    // Use shared async task waiter (with socket disabled - updates come from parent)
    const { waitForTask, handleTaskComplete } = useAsyncTaskWaiter<TaskUpdatePayload>({
        episodeId,
        resolveResult: (payload) => payload,
        timeoutMs,
        enabled: false,
    });

    // Ref to track if component is mounted
    const mountedRef = useRef(true);
    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    /**
     * Process multiple tasks in parallel with unified progress tracking
     */
    const processTasks = useCallback(async (
        tasks: TaskInfo[],
        options: ProcessTasksOptions<T> = {}
    ): Promise<TaskResult<T>[]> => {
        const { onProgress, onSuccess, onFailure, transformResult } = options;
        const total = tasks.length;
        let completed = 0;

        const results: TaskResult<T>[] = [];

        const promises = tasks.map(async (task) => {
            try {
                const payload = await waitForTask(task.id);

                if (!mountedRef.current) return;

                if (payload.status === "SUCCEEDED") {
                    const transformed = transformResult
                        ? transformResult(payload)
                        : payload as unknown as T;

                    onSuccess?.(task.panelId, payload);

                    results.push({
                        taskId: task.id,
                        panelId: task.panelId,
                        status: 'SUCCEEDED',
                        result: transformed,
                    });
                } else {
                    const status = payload.status === "TIMEOUT" ? 'TIMEOUT' : 'FAILED';
                    const error = payload.error || 'Unknown error';

                    onFailure?.(task.panelId, error);

                    results.push({
                        taskId: task.id,
                        panelId: task.panelId,
                        status,
                        error,
                    });
                }
            } catch (err) {
                if (!mountedRef.current) return;

                const error = err instanceof Error ? err.message : 'Unknown error';
                onFailure?.(task.panelId, error);

                results.push({
                    taskId: task.id,
                    panelId: task.panelId,
                    status: 'FAILED',
                    error,
                });
            } finally {
                if (mountedRef.current) {
                    completed++;
                    onProgress?.(completed, total);
                }
            }
        });

        await Promise.all(promises);
        return results;
    }, [waitForTask]);

    /**
     * Count successful results
     */
    const countSucceeded = useCallback((results: TaskResult<T>[]): number => {
        return results.filter(r => r.status === 'SUCCEEDED').length;
    }, []);

    /**
     * Count failed results
     */
    const countFailed = useCallback((results: TaskResult<T>[]): number => {
        return results.filter(r => r.status === 'FAILED' || r.status === 'TIMEOUT').length;
    }, []);

    return {
        processTasks,
        countSucceeded,
        countFailed,
        handleTaskComplete, // For WebSocket integration
    };
}
