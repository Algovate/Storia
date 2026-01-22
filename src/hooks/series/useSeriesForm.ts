"use client";

import { useCallback } from "react";
import { useToast } from "@/components/ui";
import { useSeriesData } from "@/hooks/useSeriesData";
import type { SeriesFormState } from "@/types/series";

export function useSeriesForm(seriesId: string) {
    const toast = useToast();
    const {
        series,
        isLoading,
        isSaving,
        formState,
        updateField,
        save,
        deleteSeries,
        refreshSeries,
    } = useSeriesData({ seriesId });

    const saveSeries = useCallback(async () => {
        const result = await save();
        if (result.success) {
            toast.success(result.message || "系列设置已保存");
        } else {
            toast.error(result.message || "保存失败");
        }
    }, [save, toast]);

    // Extend formState with characterCount for convenience
    const extendedFormState: SeriesFormState & { characterCount?: number } = {
        ...formState,
        characterCount: series?.characters?.length,
    };

    return {
        formState: extendedFormState,
        series,
        isLoading,
        isSaving,
        updateField,
        saveSeries,
        refreshSeries,
        deleteSeries,
    };
}
