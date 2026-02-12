"use client";

import { useState, useEffect, useCallback } from "react";
// import { useToast } from "@/components/ui"; // Removed as toast is handled in component
import type { SeriesOutlineFormState } from "@/types/planning";
import { apiGet, apiPut } from "@/lib/utils/apiClient";

interface UseSeriesOutlineOptions {
    seriesId: string;
}

const DEFAULT_OUTLINE: SeriesOutlineFormState = {
    id: "",
    logline: "",
    genre: "",
    targetLength: undefined,
    rawOutline: "",
    parsedChapters: null,
    parsedArcs: null,
    sourceMaterialId: null,
    storyBible: null,
};

export function useSeriesOutline({ seriesId }: UseSeriesOutlineOptions) {
    const [outline, setOutline] = useState<SeriesOutlineFormState>(DEFAULT_OUTLINE);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    const fetchOutline = useCallback(async () => {
        try {
            const result = await apiGet<{
                id: string;
                logline?: string | null;
                genre?: string | null;
                targetLength?: number | null;
                rawOutline?: string | null;
                parsedChapters?: string | null;
                parsedArcs?: string | null;
                sourceMaterialId?: string | null;
                storyBible?: string | null;
            }>(`/api/series/${seriesId}/outline`);

            if (result.success && result.data && result.data.id) {
                const data = result.data;
                setOutline({
                    id: data.id,
                    logline: data.logline || "",
                    genre: data.genre || "",
                    targetLength: data.targetLength ?? undefined,
                    rawOutline: data.rawOutline || "",
                    parsedChapters: data.parsedChapters || null,
                    parsedArcs: data.parsedArcs || null,
                    sourceMaterialId: data.sourceMaterialId || null,
                    storyBible: data.storyBible || null,
                });
            }
        } catch (error) {
            console.error("Failed to fetch outline:", error);
        } finally {
            setIsLoading(false);
        }
    }, [seriesId]);

    useEffect(() => {
        fetchOutline();
    }, [fetchOutline]);

    const updateOutline = useCallback(<K extends keyof SeriesOutlineFormState>(
        field: K,
        value: SeriesOutlineFormState[K]
    ) => {
        setOutline(prev => ({ ...prev, [field]: value }));
    }, []);

    const saveOutline = useCallback(async (): Promise<{ success: boolean; message?: string }> => {
        // Validation
        if (!outline.logline?.trim() && !outline.rawOutline?.trim()) {
            return { success: false, message: "请填写梗概或大纲内容" };
        }

        setIsSaving(true);
        try {
            const result = await apiPut<{
                id: string;
                logline?: string | null;
                genre?: string | null;
                targetLength?: number | null;
                rawOutline?: string | null;
                parsedChapters?: string | null;
                parsedArcs?: string | null;
                sourceMaterialId?: string | null;
                storyBible?: string | null;
            }>(`/api/series/${seriesId}/outline`, outline);

            if (result.success && result.data) {
                const updated = result.data;
                setOutline({
                    id: updated.id,
                    logline: updated.logline || "",
                    genre: updated.genre || "",
                    targetLength: updated.targetLength ?? undefined,
                    rawOutline: updated.rawOutline || "",
                    parsedChapters: updated.parsedChapters || null,
                    parsedArcs: updated.parsedArcs || null,
                    sourceMaterialId: updated.sourceMaterialId || null,
                    storyBible: updated.storyBible || null,
                });
                return { success: true };
            } else {
                return { success: false, message: result.error || "保存大纲失败" };
            }
        } catch (error) {
            console.error("Failed to save outline:", error);
            return { success: false, message: "保存大纲失败" };
        } finally {
            setIsSaving(false);
        }
    }, [seriesId, outline]);

    return {
        outline,
        isLoading,
        isSaving,
        updateOutline,
        saveOutline,
        refreshOutline: fetchOutline,
    };
}
