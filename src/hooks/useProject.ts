import { useState, useEffect, useCallback, useRef } from "react";
import { useToast } from "@/components/ui";
import type { Episode } from "@/types/episode";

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
            const res = await fetch(`/api/episodes/${episodeId}`);
            if (!res.ok) throw new Error("Failed to fetch episode");
            const data = await res.json();
            setEpisode(data);
            setError(null);
            onDataLoadedRef.current?.(data);
            return data;
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : "加载剧集失败";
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
                const res = await fetch(`/api/episodes/${episodeId}`);
                if (!res.ok) throw new Error("Failed to fetch episode");
                const data = await res.json();
                if (!cancelled) {
                    setEpisode(data);
                    setError(null);
                    setIsLoading(false);
                    onDataLoadedRef.current?.(data);
                }
            } catch (err) {
                if (!cancelled) {
                    const errorMessage = err instanceof Error ? err.message : "加载剧集失败";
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

// Legacy export for backward compatibility
export const useProject = useEpisode;
