/**
 * Episode Filtering and Sorting Utilities
 * Provides functions for searching, filtering, and sorting episodes
 */

import type { Episode } from "@/types/episode";
import type { EpisodeStatus } from "@prisma/client";
import type { RepresentationType } from "@/lib/style/profiles";
import { EPISODE_STATUS_CONFIG } from "@/lib/config/constants";

export type SortOption =
    | "updated-desc"
    | "updated-asc"
    | "created-desc"
    | "created-asc"
    | "name-asc"
    | "name-desc";

export type FilterStatus = EpisodeStatus | "all";
export type FilterMode = RepresentationType | "all";

export interface EpisodeFilters {
    search: string;
    status: FilterStatus;
    mode: FilterMode;
    seriesId?: string;
    sort: SortOption;
}

/**
 * Filter option configurations
 */
export const STATUS_FILTER_OPTIONS: Array<{ value: FilterStatus; label: string }> = [
    { value: "all", label: "全部状态" },
    { value: "INIT", label: EPISODE_STATUS_CONFIG.INIT.label },
    { value: "STORY_READY", label: EPISODE_STATUS_CONFIG.STORY_READY.label },
    { value: "REF_READY", label: EPISODE_STATUS_CONFIG.REF_READY.label },
    { value: "GENERATING", label: EPISODE_STATUS_CONFIG.GENERATING.label },
    { value: "VERIFYING", label: EPISODE_STATUS_CONFIG.VERIFYING.label },
    { value: "DONE", label: EPISODE_STATUS_CONFIG.DONE.label },
];

export const MODE_FILTER_OPTIONS: Array<{ value: FilterMode; label: string }> = [
    { value: "all", label: "全部类型" },
    { value: "comic", label: "漫画" },
    { value: "live_action", label: "真人" },
    { value: "anime", label: "动画" },
    { value: "illustration", label: "插画" },
    { value: "three_d", label: "3D" },
];

export const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
    { value: "updated-desc", label: "最近更新" },
    { value: "updated-asc", label: "最早更新" },
    { value: "created-desc", label: "最近创建" },
    { value: "created-asc", label: "最早创建" },
    { value: "name-asc", label: "名称 A-Z" },
    { value: "name-desc", label: "名称 Z-A" },
];

/**
 * Filter episodes by series
 */
export function filterBySeries(episodes: Episode[], seriesId?: string): Episode[] {
    if (!seriesId || seriesId === "all") return episodes;
    return episodes.filter(episode => episode.seriesId === seriesId);
}

/**
 * Search episodes by name or description
 */
export function searchEpisodes(episodes: Episode[], query: string): Episode[] {
    if (!query.trim()) return episodes;

    const lowerQuery = query.toLowerCase().trim();
    return episodes.filter(episode => {
        const nameMatch = episode.name.toLowerCase().includes(lowerQuery);
        const descMatch = episode.description?.toLowerCase().includes(lowerQuery);
        return nameMatch || descMatch;
    });
}

/**
 * Filter episodes by status
 */
export function filterByStatus(episodes: Episode[], status: FilterStatus): Episode[] {
    if (status === "all") return episodes;
    return episodes.filter(episode => episode.status === status);
}

/**
 * Filter episodes by comic mode
 */
export function filterByMode(episodes: Episode[], mode: FilterMode): Episode[] {
    if (mode === "all") return episodes;
    return episodes.filter(episode => episode.representationType === mode);
}

/**
 * Sort episodes
 */
export function sortEpisodes(episodes: Episode[], sort: SortOption): Episode[] {
    const sorted = [...episodes];

    switch (sort) {
        case "updated-desc":
            return sorted.sort((a, b) =>
                new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
            );
        case "updated-asc":
            return sorted.sort((a, b) =>
                new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()
            );
        case "created-desc":
            return sorted.sort((a, b) =>
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
        case "created-asc":
            return sorted.sort((a, b) =>
                new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
            );
        case "name-asc":
            return sorted.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
        case "name-desc":
            return sorted.sort((a, b) => b.name.localeCompare(a.name, "zh-CN"));
        default:
            return sorted;
    }
}


/**
 * Apply all filters and sorting to episodes
 */
export function applyFilters(
    episodes: Episode[],
    filters: EpisodeFilters
): Episode[] {
    let result = [...episodes];

    // Apply search
    result = searchEpisodes(result, filters.search);

    // Apply status filter
    result = filterByStatus(result, filters.status);

    // Apply mode filter
    result = filterByMode(result, filters.mode);

    // Apply series filter
    result = filterBySeries(result, filters.seriesId);

    // Apply sorting
    result = sortEpisodes(result, filters.sort);

    return result;
}

/**
 * Get default filters
 */
export function getDefaultFilters(): EpisodeFilters {
    return {
        search: "",
        status: "all",
        mode: "all",
        seriesId: undefined,
        sort: "updated-desc",
    };
}
