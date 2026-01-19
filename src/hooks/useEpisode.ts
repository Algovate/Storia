import { useState, useEffect, useCallback, useRef } from "react";
import { useToast } from "@/components/ui";
import type { Episode } from "@/types/episode";
import { apiGet } from "@/lib/utils/apiClient";
import { getUserFriendlyErrorMessage } from "@/lib/utils/errorMessages";

interface UseEpisodeOptions {
    episodeId: string;
    onDataLoaded?: (data: Episode) => void;
}

export function useEpisode({ episodeId, onDataLoaded }: UseEpisodeOptions) {
    const toast = useToast();
    const [episode, setEpisode] = useState<Episode | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const onDataLoadedRef = useRef(onDataLoaded);
    const toastRef = useRef(toast);

    // Update refs when they change (but don't trigger re-fetch)
    useEffect(() => {
        onDataLoadedRef.current = onDataLoaded;
    }, [onDataLoaded]);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    const refreshEpisode = useCallback(async (): Promise<Episode | null> => {
        try {
            const result = await apiGet<Episode>(`/api/episodes/${episodeId}`);
            if (!result.success || !result.data) {
                throw new Error(result.error || "Failed to fetch episode");
            }
            const data = result.data;
            setEpisode(data);
            setError(null);
            onDataLoadedRef.current?.(data);
            return data;
        } catch (err) {
            const errorMessage = getUserFriendlyErrorMessage(err, "加载剧集失败");
            setError(errorMessage);
            toastRef.current.error(errorMessage);
            return null;
        }
    }, [episodeId]);

    useEffect(() => {
        if (!episodeId) return;

        let cancelled = false;

        async function fetchEpisode() {
            setIsLoading(true);
            try {
                const result = await apiGet<Episode>(`/api/episodes/${episodeId}`);
                if (!result.success || !result.data) {
                    throw new Error(result.error || "Failed to fetch episode");
                }
                const data = result.data;
                if (!cancelled) {
                    setEpisode(data);
                    setError(null);
                    setIsLoading(false);
                    onDataLoadedRef.current?.(data);
                }
            } catch (err) {
                if (!cancelled) {
                    const errorMessage = getUserFriendlyErrorMessage(err, "加载剧集失败");
                    setError(errorMessage);
                    setIsLoading(false);
                    toastRef.current.error(errorMessage);
                }
            }
        }

        fetchEpisode();

        return () => {
            cancelled = true;
        };
    }, [episodeId]);

    return {
        episode,
        isLoading,
        error,
        refreshEpisode,
    };
}
