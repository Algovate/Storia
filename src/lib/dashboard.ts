import prisma from "@/lib/db";
import type { Project } from "@prisma/client";
import type { ProjectWithCounts } from "@/types/projectFilters";

// Type for project with includes
type ProjectWithIncludes = Project & {
    _count?: {
        panels: number;
        characters: number;
    };
    story?: {
        _count?: {
            scenes: number;
        };
    } | null;
};

// Type for series with includes
export interface SeriesWithCounts {
    id: string;
    name: string;
    description: string | null;
    _count?: {
        projects?: number;
        characters?: number;
        locations?: number;
    };
}

export interface DashboardStats {
    totalProjects: number;
    inProgressCount: number;
    completedCount: number;
    totalPanels: number;
    totalCharacters: number;
}

export interface DashboardData {
    projects: ProjectWithCounts[];
    series: SeriesWithCounts[];
    stats: DashboardStats;
    latestProjectId?: string;
}

/**
 * Fetches all dashboard data including projects, series, and statistics
 */
export async function fetchDashboardData(): Promise<DashboardData> {
    const [projects, series] = await Promise.all([
        prisma.project.findMany({
            orderBy: { updatedAt: "desc" },
            include: {
                _count: {
                    select: {
                        panels: true,
                        characters: true,
                    },
                },
                story: {
                    include: {
                        _count: {
                            select: {
                                scenes: true,
                            },
                        },
                    },
                },
                series: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
            },
        }),
        prisma.series.findMany({
            orderBy: { updatedAt: "desc" },
            include: {
                _count: {
                    select: {
                        projects: true,
                        characters: true,
                        locations: true,
                    },
                },
            },
        }),
    ]);

    // Calculate statistics
    const stats = calculateStats(projects as ProjectWithIncludes[]);

    // Transform projects to include counts
    const projectsWithCounts = transformProjects(projects as ProjectWithIncludes[]);

    // Get the latest project ID for "Continue" action
    const latestProjectId = projects.length > 0 ? projects[0].id : undefined;

    return {
        projects: projectsWithCounts,
        series,
        stats,
        latestProjectId,
    };
}

/**
 * Calculates dashboard statistics from project list
 */
function calculateStats(projects: ProjectWithIncludes[]): DashboardStats {
    return {
        totalProjects: projects.length,
        inProgressCount: projects.filter(
            (p) => p.status !== "DONE" && p.status !== "INIT"
        ).length,
        completedCount: projects.filter((p) => p.status === "DONE").length,
        totalPanels: projects.reduce((sum, p) => sum + (p._count?.panels || 0), 0),
        totalCharacters: projects.reduce((sum, p) => sum + (p._count?.characters || 0), 0),
    };
}

/**
 * Transforms raw project data to include flattened counts
 */
function transformProjects(projects: ProjectWithIncludes[]): ProjectWithCounts[] {
    return projects.map((p) => ({
        ...p,
        panelCount: p._count?.panels || 0,
        characterCount: p._count?.characters || 0,
        sceneCount: p.story?._count?.scenes || 0,
    })) as ProjectWithCounts[];
}
