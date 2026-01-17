/**
 * Hook for managing episode filters state
 */

import { useState, useMemo, useCallback } from "react";
import { applyFilters, getDefaultFilters, type EpisodeFilters } from "@/lib/episode/filters";
import type { EpisodeWithCounts } from "@/types/episodeFilters";

export function useEpisodeFilters(episodes: EpisodeWithCounts[]) {
    const [filters, setFilters] = useState<EpisodeFilters>(getDefaultFilters());

    const filteredEpisodes = useMemo(() => {
        return applyFilters(episodes, filters) as EpisodeWithCounts[];
    }, [episodes, filters]);

    const updateSearch = useCallback((search: string) => {
        setFilters(prev => ({ ...prev, search }));
    }, []);

    const updateStatus = useCallback((status: EpisodeFilters["status"]) => {
        setFilters(prev => ({ ...prev, status }));
    }, []);

    const updateMode = useCallback((mode: EpisodeFilters["mode"]) => {
        setFilters(prev => ({ ...prev, mode }));
    }, []);

    const updateSort = useCallback((sort: EpisodeFilters["sort"]) => {
        setFilters(prev => ({ ...prev, sort }));
    }, []);

    const updateSeriesId = useCallback((seriesId: string | undefined) => {
        setFilters(prev => ({ ...prev, seriesId }));
    }, []);

    const resetFilters = useCallback(() => {
        setFilters(getDefaultFilters());
    }, []);

    return {
        filters,
        filteredEpisodes,
        updateSearch,
        updateStatus,
        updateMode,
        updateSeriesId,
        updateSort,
        resetFilters,
    };
}

