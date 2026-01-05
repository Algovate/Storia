/**
 * Project Filtering and Sorting Utilities
 * Provides functions for searching, filtering, and sorting projects
 */

import type { Project } from "@/types/project";
import type { ProjectStatus } from "@prisma/client";
import type { RepresentationType } from "@/lib/styleProfiles";
import { PROJECT_STATUS_CONFIG } from "./constants";

export type SortOption =
    | "updated-desc"
    | "updated-asc"
    | "created-desc"
    | "created-asc"
    | "name-asc"
    | "name-desc";

export type FilterStatus = ProjectStatus | "all";
export type FilterMode = RepresentationType | "all";

export interface ProjectFilters {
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
    { value: "INIT", label: PROJECT_STATUS_CONFIG.INIT.label },
    { value: "STORY_READY", label: PROJECT_STATUS_CONFIG.STORY_READY.label },
    { value: "REF_READY", label: PROJECT_STATUS_CONFIG.REF_READY.label },
    { value: "GENERATING", label: PROJECT_STATUS_CONFIG.GENERATING.label },
    { value: "VERIFYING", label: PROJECT_STATUS_CONFIG.VERIFYING.label },
    { value: "DONE", label: PROJECT_STATUS_CONFIG.DONE.label },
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
 * Filter projects by series
 */
export function filterBySeries(projects: Project[], seriesId?: string): Project[] {
    if (!seriesId || seriesId === "all") return projects;
    return projects.filter(project => project.seriesId === seriesId);
}

/**
 * Search projects by name or description
 */
export function searchProjects(projects: Project[], query: string): Project[] {
    if (!query.trim()) return projects;

    const lowerQuery = query.toLowerCase().trim();
    return projects.filter(project => {
        const nameMatch = project.name.toLowerCase().includes(lowerQuery);
        const descMatch = project.description?.toLowerCase().includes(lowerQuery);
        return nameMatch || descMatch;
    });
}

/**
 * Filter projects by status
 */
export function filterByStatus(projects: Project[], status: FilterStatus): Project[] {
    if (status === "all") return projects;
    return projects.filter(project => project.status === status);
}

/**
 * Filter projects by comic mode
 */
export function filterByMode(projects: Project[], mode: FilterMode): Project[] {
    if (mode === "all") return projects;
    return projects.filter(project => project.representationType === mode);
}

/**
 * Sort projects
 */
export function sortProjects(projects: Project[], sort: SortOption): Project[] {
    const sorted = [...projects];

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
 * Apply all filters and sorting to projects
 */
export function applyFilters(
    projects: Project[],
    filters: ProjectFilters
): Project[] {
    let result = [...projects];

    // Apply search
    result = searchProjects(result, filters.search);

    // Apply status filter
    result = filterByStatus(result, filters.status);

    // Apply mode filter
    result = filterByMode(result, filters.mode);

    // Apply series filter
    result = filterBySeries(result, filters.seriesId);

    // Apply sorting
    result = sortProjects(result, filters.sort);

    return result;
}

/**
 * Get default filters
 */
export function getDefaultFilters(): ProjectFilters {
    return {
        search: "",
        status: "all",
        mode: "all",
        seriesId: undefined,
        sort: "updated-desc",
    };
}
