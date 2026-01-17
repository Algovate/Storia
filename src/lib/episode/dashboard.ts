import prisma from "@/lib/infra/db";
import type { Episode } from "@prisma/client";
import type { EpisodeWithCounts } from "@/types/episode";

// Type for episode with includes
type EpisodeWithIncludes = Episode & {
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
        episodes?: number;
        characters?: number;
        locations?: number;
    };
}

export interface DashboardStats {
    totalEpisodes: number;
    inProgressCount: number;
    completedCount: number;
    totalPanels: number;
    totalCharacters: number;
}

export interface DashboardData {
    episodes: EpisodeWithCounts[];
    series: SeriesWithCounts[];
    stats: DashboardStats;
    latestEpisodeId?: string;
}

/**
 * Fetches all dashboard data including episodes, series, and statistics
 */
export async function fetchDashboardData(): Promise<DashboardData> {
    const [episodes, series] = await Promise.all([
        prisma.episode.findMany({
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
                        episodes: true,
                        characters: true,
                        locations: true,
                    },
                },
            },
        }),
    ]);

    // Calculate statistics
    const stats = calculateStats(episodes as EpisodeWithIncludes[]);

    // Transform episodes to include counts
    const episodesWithCounts = transformEpisodes(episodes as EpisodeWithIncludes[]);

    // Get the latest episode ID for "Continue" action
    const latestEpisodeId = episodes.length > 0 ? episodes[0].id : undefined;

    return {
        episodes: episodesWithCounts,
        series,
        stats,
        latestEpisodeId,
    };
}

/**
 * Calculates dashboard statistics from episode list
 */
function calculateStats(episodes: EpisodeWithIncludes[]): DashboardStats {
    return {
        totalEpisodes: episodes.length,
        inProgressCount: episodes.filter(
            (e) => e.status !== "DONE" && e.status !== "INIT"
        ).length,
        completedCount: episodes.filter((e) => e.status === "DONE").length,
        totalPanels: episodes.reduce((sum, e) => sum + (e._count?.panels || 0), 0),
        totalCharacters: episodes.reduce((sum, e) => sum + (e._count?.characters || 0), 0),
    };
}

/**
 * Transforms raw episode data to include flattened counts
 */
function transformEpisodes(episodes: EpisodeWithIncludes[]): EpisodeWithCounts[] {
    return episodes.map((e) => ({
        ...e,
        panelCount: e._count?.panels || 0,
        characterCount: e._count?.characters || 0,
        sceneCount: e.story?._count?.scenes || 0,
    })) as EpisodeWithCounts[];
}
