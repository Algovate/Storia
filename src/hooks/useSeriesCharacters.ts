import { useState, useEffect, useCallback } from "react";
import { useToast } from "@/components/ui";
import type { SeriesCharacter } from "@prisma/client";

interface UseSeriesCharactersOptions {
    seriesId: string | null;
}

export function useSeriesCharacters({ seriesId }: UseSeriesCharactersOptions) {
    const toast = useToast();
    const [seriesCharacters, setSeriesCharacters] = useState<SeriesCharacter[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const fetchSeriesCharacters = useCallback(async () => {
        if (!seriesId) return;

        setIsLoading(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/characters`);
            if (!res.ok) throw new Error("Failed to fetch series characters");
            const data = await res.json();
            setSeriesCharacters(data);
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
