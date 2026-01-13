import { useState, useEffect, useCallback } from "react";
import { useToast } from "@/components/ui";
import type { SeriesItem } from "@prisma/client";

interface UseSeriesItemsOptions {
    seriesId: string | null;
}

export function useSeriesItems({ seriesId }: UseSeriesItemsOptions) {
    const toast = useToast();
    const [seriesItems, setSeriesItems] = useState<SeriesItem[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const fetchSeriesItems = useCallback(async () => {
        if (!seriesId) return;

        setIsLoading(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/items`);
            if (!res.ok) throw new Error("Failed to fetch series items");
            const data = await res.json();
            setSeriesItems(data);
        } catch (error) {
            console.error(error);
            // Don't toast on initial load error to avoid spam if just not set up
        } finally {
            setIsLoading(false);
        }
    }, [seriesId]);

    useEffect(() => {
        fetchSeriesItems();
    }, [fetchSeriesItems]);

    return {
        seriesItems,
        isLoading,
        refresh: fetchSeriesItems
    };
}
