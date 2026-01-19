import { useState, useEffect, useCallback } from "react";
import type { SeriesItem } from "@prisma/client";
import { apiGet } from "@/lib/utils/apiClient";

interface UseSeriesItemsOptions {
    seriesId: string | null;
}

export function useSeriesItems({ seriesId }: UseSeriesItemsOptions) {
    const [seriesItems, setSeriesItems] = useState<SeriesItem[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const fetchSeriesItems = useCallback(async () => {
        if (!seriesId) return;

        setIsLoading(true);
        try {
            const result = await apiGet<SeriesItem[]>(`/api/series/${seriesId}/items`);
            if (result.success && result.data) {
                setSeriesItems(result.data);
            }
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
