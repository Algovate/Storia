"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useToast } from "@/components/ui";
import type { EpisodeBrief } from "@/types/planning";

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
            toastRef.current.error("Failed to load episode briefs");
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
                toastRef.current.error("Failed to fetch outline");
                return false;
            }

            const outline = await outlineRes.json();
            if (!outline || !outline.id) {
                toastRef.current.error("Please save the Series Outline first");
                return false;
            }

            const res = await fetch(`/api/series/${seriesId}/briefs`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    outlineId: outline.id,
                    episodeNumber: nextEpisode,
                    synopsis: "New Episode Draft",
                }),
            });

            if (res.ok) {
                await fetchBriefs();
                toastRef.current.success("Episode brief created");
                return true;
            } else {
                toastRef.current.error("Failed to create brief");
                return false;
            }
        } catch (error) {
            console.error("Failed to create brief:", error);
            toastRef.current.error("Failed to create brief");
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
                toastRef.current.success("Brief updated");
                return true;
            } else {
                toastRef.current.error("Failed to update brief");
                return false;
            }
        } catch (error) {
            console.error("Failed to update brief:", error);
            toastRef.current.error("Failed to update brief");
            return false;
        }
    }, [seriesId, fetchBriefs]);

    const deleteBrief = useCallback(async (id: string): Promise<boolean> => {
        if (!confirm("Are you sure you want to delete this episode brief?")) {
            return false;
        }

        try {
            const res = await fetch(`/api/series/${seriesId}/briefs/${id}`, {
                method: "DELETE",
            });

            if (res.ok) {
                await fetchBriefs();
                toastRef.current.success("Brief deleted");
                return true;
            } else {
                toastRef.current.error("Failed to delete brief");
                return false;
            }
        } catch (error) {
            console.error("Failed to delete brief:", error);
            toastRef.current.error("Failed to delete brief");
            return false;
        }
    }, [seriesId, fetchBriefs]);

    return {
        briefs,
        isLoading,
        addBrief,
        updateBrief,
        deleteBrief,
        refreshBriefs: fetchBriefs,
    };
}
