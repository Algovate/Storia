import { useState, useCallback, useEffect } from "react";
import type { SeriesLocation } from "@/types/episode";
import { apiGet } from "@/lib/utils/apiClient";

interface UseSeriesLocationsOptions {
    seriesId: string | null;
}

export function useSeriesLocations({ seriesId }: UseSeriesLocationsOptions) {
    const [seriesLocations, setSeriesLocations] = useState<SeriesLocation[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const fetchSeriesLocations = useCallback(async () => {
        if (!seriesId) return;

        setIsLoading(true);
        try {
            const result = await apiGet<SeriesLocation[]>(`/api/series/${seriesId}/locations`);
            if (result.success && result.data) {
                setSeriesLocations(result.data);
            }
        } catch (error) {
            console.error(error);
            // Don't toast on initial load error to avoid spam if just not set up
        } finally {
            setIsLoading(false);
        }
    }, [seriesId]);

    useEffect(() => {
        fetchSeriesLocations();
    }, [fetchSeriesLocations]);

    return {
        seriesLocations,
        isLoading,
        refresh: fetchSeriesLocations
    };
}
