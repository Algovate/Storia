"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useToast } from "@/components/ui";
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
    const toast = useToast();
    const toastRef = useRef(toast);

    const [outline, setOutline] = useState<SeriesOutlineFormState>(DEFAULT_OUTLINE);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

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
            toastRef.current.error("Failed to load outline");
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

    const saveOutline = useCallback(async (): Promise<boolean> => {
        if (!outline.logline) {
            toastRef.current.error("Logline is required");
            return false;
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
                toastRef.current.success("Outline saved");
                return true;
            } else {
                toastRef.current.error("Failed to save outline");
                return false;
            }
        } catch (error) {
            console.error("Failed to save outline:", error);
            toastRef.current.error("Failed to save outline");
            return false;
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
