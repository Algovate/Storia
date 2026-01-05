/**
 * Hook for managing project filters state
 */

import { useState, useMemo, useCallback } from "react";
import { applyFilters, getDefaultFilters, type ProjectFilters } from "@/lib/projectFilters";
import type { ProjectWithCounts } from "@/types/projectFilters";

export function useProjectFilters(projects: ProjectWithCounts[]) {
    const [filters, setFilters] = useState<ProjectFilters>(getDefaultFilters());

    const filteredProjects = useMemo(() => {
        return applyFilters(projects, filters) as ProjectWithCounts[];
    }, [projects, filters]);

    const updateSearch = useCallback((search: string) => {
        setFilters(prev => ({ ...prev, search }));
    }, []);

    const updateStatus = useCallback((status: ProjectFilters["status"]) => {
        setFilters(prev => ({ ...prev, status }));
    }, []);

    const updateMode = useCallback((mode: ProjectFilters["mode"]) => {
        setFilters(prev => ({ ...prev, mode }));
    }, []);

    const updateSort = useCallback((sort: ProjectFilters["sort"]) => {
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
        filteredProjects,
        updateSearch,
        updateStatus,
        updateMode,
        updateSeriesId,
        updateSort,
        resetFilters,
    };
}

