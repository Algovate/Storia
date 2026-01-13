import { useState, useCallback, useEffect } from "react";
import { useToast } from "@/components/ui";
import type { SeriesLocation } from "@/types/episode";

interface UseSeriesLocationsOptions {
    seriesId: string | null;
}

export function useSeriesLocations({ seriesId }: UseSeriesLocationsOptions) {
    const toast = useToast();
    const [seriesLocations, setSeriesLocations] = useState<SeriesLocation[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const fetchSeriesLocations = useCallback(async () => {
        if (!seriesId) return;

        setIsLoading(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/locations`);
            if (!res.ok) throw new Error("Failed to fetch series locations");
            const data = await res.json();
            setSeriesLocations(data);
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
