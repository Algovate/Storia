"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useToast } from "@/components/ui";
import type { EpisodeBrief, BatchCreateResult } from "@/types/planning";

interface UseEpisodeBriefsOptions {
    seriesId: string;
}

export function useEpisodeBriefs({ seriesId }: UseEpisodeBriefsOptions) {
    const toast = useToast();
    const toastRef = useRef(toast);

    const [briefs, setBriefs] = useState<EpisodeBrief[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    const fetchBriefs = useCallback(async () => {
        try {
            const res = await fetch(`/api/series/${seriesId}/briefs`);
            if (res.ok) {
                const data = await res.json();
                setBriefs(data);
            }
        } catch (error) {
            console.error("Failed to fetch briefs:", error);
            toastRef.current.error("加载分集规划失败");
        } finally {
            setIsLoading(false);
        }
    }, [seriesId]);

    useEffect(() => {
        fetchBriefs();
    }, [fetchBriefs]);

    const addBrief = useCallback(async (): Promise<boolean> => {
        const nextEpisode = briefs.length > 0
            ? Math.max(...briefs.map(b => b.episodeNumber)) + 1
            : 1;

        try {
            // First, ensure outline exists
            const outlineRes = await fetch(`/api/series/${seriesId}/outline`);
            if (!outlineRes.ok) {
                toastRef.current.error("获取系列大纲失败");
                return false;
            }

            const outline = await outlineRes.json();
            if (!outline || !outline.id) {
                toastRef.current.error("请先保存系列大纲");
                return false;
            }

            const res = await fetch(`/api/series/${seriesId}/briefs`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    outlineId: outline.id,
                    episodeNumber: nextEpisode,
                    synopsis: "新分集草稿",
                }),
            });

            if (res.ok) {
                await fetchBriefs();
                toastRef.current.success("分集规划已创建");
                return true;
            } else {
                toastRef.current.error("创建分集规划失败");
                return false;
            }
        } catch (error) {
            console.error("Failed to create brief:", error);
            toastRef.current.error("创建分集规划失败");
            return false;
        }
    }, [seriesId, briefs, fetchBriefs]);

    const updateBrief = useCallback(async (
        id: string,
        data: Partial<Omit<EpisodeBrief, 'id' | 'seriesId' | 'outlineId'>>
    ): Promise<boolean> => {
        try {
            const res = await fetch(`/api/series/${seriesId}/briefs/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
            });

            if (res.ok) {
                await fetchBriefs();
                toastRef.current.success("分集规划已更新");
                return true;
            } else {
                toastRef.current.error("更新分集规划失败");
                return false;
            }
        } catch (error) {
            console.error("Failed to update brief:", error);
            toastRef.current.error("更新分集规划失败");
            return false;
        }
    }, [seriesId, fetchBriefs]);

    const deleteBrief = useCallback(async (id: string): Promise<boolean> => {
        if (!confirm("确定要删除这个分集规划吗？")) {
            return false;
        }

        try {
            const res = await fetch(`/api/series/${seriesId}/briefs/${id}`, {
                method: "DELETE",
            });

            if (res.ok) {
                await fetchBriefs();
                toastRef.current.success("分集规划已删除");
                return true;
            } else {
                toastRef.current.error("删除分集规划失败");
                return false;
            }
        } catch (error) {
            console.error("Failed to delete brief:", error);
            toastRef.current.error("删除分集规划失败");
            return false;
        }
    }, [seriesId, fetchBriefs]);

    const batchCreateEpisodes = useCallback(async (briefIds: string[]): Promise<void> => {
        try {
            const res = await fetch(`/api/series/${seriesId}/episodes/batch-create`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ briefIds }),
            });

            if (res.ok) {
                const result: BatchCreateResult = await res.json();
                await fetchBriefs();

                if (result.createdEpisodes.length > 0) {
                    toastRef.current.success(`成功创建 ${result.createdEpisodes.length} 个剧集`);
                }
                if (result.failed.length > 0) {
                    toastRef.current.warning(`${result.failed.length} 个创建失败`);
                }
            } else {
                const error = await res.json();
                toastRef.current.error(error.error || "批量创建失败");
            }
        } catch (error) {
            console.error("Failed to batch create episodes:", error);
            toastRef.current.error("批量创建失败");
        }
    }, [seriesId, fetchBriefs]);

    const createEpisodeFromBrief = useCallback(async (briefId: string): Promise<boolean> => {
        try {
            const res = await fetch(`/api/series/${seriesId}/episodes/batch-create`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ briefIds: [briefId] }),
            });

            if (res.ok) {
                const result: BatchCreateResult = await res.json();
                await fetchBriefs();

                if (result.createdEpisodes.length > 0) {
                    toastRef.current.success("剧集已创建");
                    return true;
                } else if (result.failed.length > 0) {
                    toastRef.current.error(result.failed[0].error || "创建剧集失败");
                    return false;
                }
            } else {
                const error = await res.json();
                toastRef.current.error(error.error || "创建剧集失败");
                return false;
            }
        } catch (error) {
            console.error("Failed to create episode:", error);
            toastRef.current.error("创建剧集失败");
            return false;
        }
        return false;
    }, [seriesId, fetchBriefs]);

    const reorderBriefs = useCallback(async (briefIds: string[]): Promise<boolean> => {
        try {
            // Optimistically update UI
            const reorderedBriefs = briefIds.map(id => briefs.find(b => b.id === id)!).filter(Boolean);
            setBriefs(reorderedBriefs);

            const res = await fetch(`/api/series/${seriesId}/briefs/reorder`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ briefIds }),
            });

            if (res.ok) {
                // Refresh to get server state with updated episode numbers
                await fetchBriefs();
                return true;
            } else {
                // Revert on error
                await fetchBriefs();
                toastRef.current.error("分集排序失败");
                return false;
            }
        } catch (error) {
            console.error("Failed to reorder briefs:", error);
            await fetchBriefs();
            toastRef.current.error("分集排序失败");
            return false;
        }
    }, [seriesId, briefs, fetchBriefs]);

    return {
        briefs,
        isLoading,
        addBrief,
        updateBrief,
        deleteBrief,
        batchCreateEpisodes,
        createEpisodeFromBrief,
        reorderBriefs,
        refreshBriefs: fetchBriefs,
    };
}
