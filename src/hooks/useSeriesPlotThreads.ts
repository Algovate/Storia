"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useToast } from "@/components/ui";
import type { PlotThread, CreateThreadData } from "@/components/series/settings/PlotThreadPanel";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/utils/apiClient";

interface UseSeriesPlotThreadsOptions {
    seriesId: string;
}

export function useSeriesPlotThreads({ seriesId }: UseSeriesPlotThreadsOptions) {
    const toast = useToast();
    const toastRef = useRef(toast);

    const [plotThreads, setPlotThreads] = useState<PlotThread[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isCreating, setIsCreating] = useState(false);
    const [isUpdatingId, setIsUpdatingId] = useState<string | null>(null);
    const [isDeletingId, setIsDeletingId] = useState<string | null>(null);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    const fetchPlotThreads = useCallback(async () => {
        try {
            const result = await apiGet<PlotThread[]>(`/api/series/${seriesId}/plot-threads`);
            if (result.success && result.data) {
                setPlotThreads(result.data);
            } else {
                throw new Error(result.error || "Failed to fetch plot threads");
            }
        } catch (error) {
            console.error("Failed to fetch plot threads:", error);
            toastRef.current.error("加载剧情线失败");
        } finally {
            setIsLoading(false);
        }
    }, [seriesId]);

    useEffect(() => {
        fetchPlotThreads();
    }, [fetchPlotThreads]);

    const createThread = useCallback(async (data: CreateThreadData): Promise<boolean> => {
        setIsCreating(true);
        try {
            const result = await apiPost<PlotThread>(
                `/api/series/${seriesId}/plot-threads`,
                data
            );

            if (!result.success || !result.data) {
                throw new Error(result.error || "Failed to create plot thread");
            }

            const newThread = result.data;
            setPlotThreads(prev => [newThread, ...prev]);
            toastRef.current.success(`剧情线 "${data.name}" 已创建`);
            return true;
        } catch {
            toastRef.current.error("创建剧情线失败");
            return false;
        } finally {
            setIsCreating(false);
        }
    }, [seriesId]);

    const updateThread = useCallback(async (
        threadId: string,
        data: Partial<PlotThread>
    ): Promise<boolean> => {
        setIsUpdatingId(threadId);
        try {
            const result = await apiPatch<PlotThread>(
                `/api/series/${seriesId}/plot-threads/${threadId}`,
                data
            );

            if (!result.success || !result.data) {
                throw new Error(result.error || "Failed to update plot thread");
            }

            const updated = result.data;
            setPlotThreads(prev => prev.map(t => t.id === threadId ? updated : t));
            toastRef.current.success("剧情线已更新");
            return true;
        } catch {
            toastRef.current.error("更新剧情线失败");
            return false;
        } finally {
            setIsUpdatingId(null);
        }
    }, [seriesId]);

    const deleteThread = useCallback(async (threadId: string): Promise<boolean> => {
        setIsDeletingId(threadId);
        try {
            const result = await apiDelete(`/api/series/${seriesId}/plot-threads/${threadId}`);

            if (!result.success) {
                throw new Error(result.error || "Failed to delete plot thread");
            }

            setPlotThreads(prev => prev.filter(t => t.id !== threadId));
            toastRef.current.success("剧情线已删除");
            return true;
        } catch {
            toastRef.current.error("删除剧情线失败");
            return false;
        } finally {
            setIsDeletingId(null);
        }
    }, [seriesId]);

    return {
        plotThreads,
        isLoading,
        isCreating,
        isUpdatingId,
        isDeletingId,
        createThread,
        updateThread,
        deleteThread,
        refreshPlotThreads: fetchPlotThreads,
    };
}
