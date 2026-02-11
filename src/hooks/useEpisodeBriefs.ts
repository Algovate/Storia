"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useToast } from "@/components/ui";
import type { EpisodeBrief, BatchCreateResult } from "@/types/planning";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/utils/apiClient";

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
            const result = await apiGet<EpisodeBrief[]>(`/api/series/${seriesId}/briefs`);
            if (result.success && result.data) {
                setBriefs(result.data);
            } else {
                throw new Error(result.error || "Failed to fetch briefs");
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

    const addBrief = useCallback(async (options?: { arcId?: string }): Promise<boolean> => {
        const nextEpisode = briefs.length > 0
            ? Math.max(...briefs.map(b => b.episodeNumber)) + 1
            : 1;

        try {
            // First, ensure outline exists
            const outlineResult = await apiGet<{ id?: string }>(`/api/series/${seriesId}/outline`);
            if (!outlineResult.success || !outlineResult.data?.id) {
                toastRef.current.error("无法创建分集：请先在左侧完成并保存‘系列大纲’");
                return false;
            }

            const result = await apiPost<EpisodeBrief>(
                `/api/series/${seriesId}/briefs`,
                {
                    outlineId: outlineResult.data.id,
                    episodeNumber: nextEpisode,
                    synopsis: "新分集草稿",
                    arcId: options?.arcId
                }
            );

            if (result.success) {
                await fetchBriefs();
                toastRef.current.success("分集规划已创建");
                return true;
            } else {
                toastRef.current.error(result.error || "创建分集规划失败");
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
            const result = await apiPatch<EpisodeBrief>(
                `/api/series/${seriesId}/briefs/${id}`,
                data
            );

            if (result.success) {
                await fetchBriefs();
                toastRef.current.success("分集规划已更新");
                return true;
            } else {
                toastRef.current.error(result.error || "更新分集规划失败");
                return false;
            }
        } catch (error) {
            console.error("Failed to update brief:", error);
            toastRef.current.error("更新分集规划失败");
            return false;
        }
    }, [seriesId, fetchBriefs]);

    const deleteBrief = useCallback(async (id: string): Promise<boolean> => {
        try {
            const result = await apiDelete(`/api/series/${seriesId}/briefs/${id}`);

            if (result.success) {
                await fetchBriefs();
                toastRef.current.success("分集规划已删除");
                return true;
            } else {
                toastRef.current.error(result.error || "删除分集规划失败");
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
            const result = await apiPost<BatchCreateResult>(
                `/api/series/${seriesId}/episodes/batch-create`,
                { briefIds }
            );

            if (result.success && result.data) {
                await fetchBriefs();

                if (result.data.createdEpisodes.length > 0) {
                    toastRef.current.success(`成功创建 ${result.data.createdEpisodes.length} 个剧集`);
                }
                if (result.data.failed.length > 0) {
                    toastRef.current.warning(`${result.data.failed.length} 个创建失败`);
                }
            } else {
                toastRef.current.error(result.error || "批量创建失败");
            }
        } catch (error) {
            console.error("Failed to batch create episodes:", error);
            toastRef.current.error("批量创建失败");
        }
    }, [seriesId, fetchBriefs]);

    const createEpisodeFromBrief = useCallback(async (briefId: string): Promise<string | null> => {
        try {
            const result = await apiPost<BatchCreateResult>(
                `/api/series/${seriesId}/episodes/batch-create`,
                { briefIds: [briefId] }
            );

            if (result.success && result.data) {
                await fetchBriefs();

                if (result.data.createdEpisodes.length > 0) {
                    toastRef.current.success("剧集已创建");
                    return result.data.createdEpisodes[0].episodeId;
                } else if (result.data.failed.length > 0) {
                    toastRef.current.error(result.data.failed[0].error || "创建剧集失败");
                    return null;
                }
            } else {
                toastRef.current.error(result.error || "创建剧集失败");
                return null;
            }
        } catch (error) {
            console.error("Failed to create episode:", error);
            toastRef.current.error("创建剧集失败");
            return null;
        }
        return null;
    }, [seriesId, fetchBriefs]);

    const reorderBriefs = useCallback(async (briefIds: string[]): Promise<boolean> => {
        try {
            // Optimistically update UI
            const reorderedBriefs = briefIds.map(id => briefs.find(b => b.id === id)!).filter(Boolean);
            setBriefs(reorderedBriefs);

            const result = await apiPost(
                `/api/series/${seriesId}/briefs/reorder`,
                { briefIds }
            );

            if (result.success) {
                // Refresh to get server state with updated episode numbers
                await fetchBriefs();
                return true;
            } else {
                // Revert on error
                await fetchBriefs();
                toastRef.current.error(result.error || "分集排序失败");
                return false;
            }
        } catch (error) {
            console.error("Failed to reorder briefs:", error);
            await fetchBriefs();
            toastRef.current.error("分集排序失败");
            return false;
        }
    }, [seriesId, briefs, fetchBriefs]);

    const updateEpisodeStory = useCallback(async (
        episodeId: string,
        rawText: string,
        analysis?: any
    ): Promise<boolean> => {
        try {
            const result = await apiPatch(
                `/api/episodes/${episodeId}/story`,
                {
                    rawText,
                    storySummary: analysis ? JSON.stringify(analysis) : undefined
                }
            );

            if (result.success) {
                return true;
            } else {
                toastRef.current.error(result.error || "保存剧本失败");
                return false;
            }
        } catch (error) {
            console.error("Failed to update story:", error);
            toastRef.current.error("保存剧本失败");
            return false;
        }
    }, [seriesId]);

    const expandBriefToStory = useCallback(async (
        briefId: string,
        options?: {
            targetWordCount?: number;
            includeContext?: boolean;
        }
    ): Promise<{
        success: boolean;
        rawText?: string;
        wordCount?: number;
        estimatedDuration?: number;
        error?: string;
        analysis?: {
            hook: string;
            cliffhanger: string;
            highPoints: string[];
        };
    }> => {
        try {
            const result = await apiPost<{
                rawText: string;
                wordCount: number;
                estimatedDuration: number;
                usedContext: {
                    previousEpisode?: string;
                    characters: string[];
                    locations: string[];
                    items: string[];
                };
                analysis?: {
                    hook: string;
                    cliffhanger: string;
                    highPoints: string[];
                };
            }>(
                `/api/series/${seriesId}/briefs/${briefId}/expand-story`,
                options || {}
            );

            if (result.success && result.data) {
                // Handle nested data structure from API response
                // API returns { success: true, data: { rawText: ... } }
                // apiClient types T as the whole response body
                const responseBody = result.data as any;
                const actualData = responseBody.data || responseBody;

                return {
                    success: true,
                    rawText: actualData.rawText,
                    wordCount: actualData.wordCount,
                    estimatedDuration: actualData.estimatedDuration,
                    analysis: actualData.analysis,
                };
            } else {
                toastRef.current.error(result.error || "AI 展开剧本失败");
                return {
                    success: false,
                    error: result.error || "AI 展开剧本失败",
                };
            }
        } catch (error) {
            console.error("Failed to expand brief to story:", error);
            toastRef.current.error("AI 展开剧本失败");
            return {
                success: false,
                error: error instanceof Error ? error.message : "AI 展开剧本失败",
            };
        }
    }, [seriesId]);

    return {
        briefs,
        isLoading,
        addBrief,
        updateBrief,
        deleteBrief,
        batchCreateEpisodes,
        createEpisodeFromBrief,
        expandBriefToStory,
        updateEpisodeStory,
        reorderBriefs,
        refreshBriefs: fetchBriefs,
    };
}
