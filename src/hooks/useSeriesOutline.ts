"use client";

import { useState, useEffect, useCallback } from "react";
// import { useToast } from "@/components/ui"; // Removed as toast is handled in component
import type { SeriesOutlineFormState } from "@/types/planning";

interface UseSeriesOutlineOptions {
    seriesId: string;
}

const DEFAULT_OUTLINE: SeriesOutlineFormState = {
    id: "",
    logline: "",
    genre: "",
    targetLength: undefined,
    rawOutline: "",
};

export function useSeriesOutline({ seriesId }: UseSeriesOutlineOptions) {
    const [outline, setOutline] = useState<SeriesOutlineFormState>(DEFAULT_OUTLINE);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    const fetchOutline = useCallback(async () => {
        try {
            const res = await fetch(`/api/series/${seriesId}/outline`);
            if (res.ok) {
                const data = await res.json();
                if (data && data.id) {
                    setOutline({
                        id: data.id,
                        logline: data.logline || "",
                        genre: data.genre || "",
                        targetLength: data.targetLength,
                        rawOutline: data.rawOutline || "",
                    });
                }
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
            const res = await fetch(`/api/series/${seriesId}/outline`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(outline),
            });

            if (res.ok) {
                const updated = await res.json();
                setOutline({
                    id: updated.id,
                    logline: updated.logline || "",
                    genre: updated.genre || "",
                    targetLength: updated.targetLength,
                    rawOutline: updated.rawOutline || "",
                });
                return { success: true };
            } else {
                return { success: false, message: "保存大纲失败" };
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
