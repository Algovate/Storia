import { useState, useEffect, useCallback } from "react";
import type { SeriesCharacter } from "@/types/episode";
import { apiGet } from "@/lib/utils/apiClient";

interface UseSeriesCharactersOptions {
    seriesId: string | null;
}

export function useSeriesCharacters({ seriesId }: UseSeriesCharactersOptions) {
    const [seriesCharacters, setSeriesCharacters] = useState<SeriesCharacter[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const fetchSeriesCharacters = useCallback(async () => {
        if (!seriesId) return;

        setIsLoading(true);
        try {
            const result = await apiGet<SeriesCharacter[]>(`/api/series/${seriesId}/characters?include=forms`);
            if (result.success && result.data) {
                setSeriesCharacters(result.data);
            }
        } catch (error) {
            console.error(error);
            // Don't toast on initial load error to avoid spam if just not set up
        } finally {
            setIsLoading(false);
        }
    }, [seriesId]);

    useEffect(() => {
        fetchSeriesCharacters();
    }, [fetchSeriesCharacters]);

    return {
        seriesCharacters,
        isLoading,
        refresh: fetchSeriesCharacters
    };
}
