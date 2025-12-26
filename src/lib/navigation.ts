export type IconName = "BookText" | "Users" | "LayoutGrid" | "Clapperboard" | "Download";

export interface EntityNavigationStep {
    id: string;
    title: string;
    description: string;
    icon: IconName;
    href: string;
    status: "completed" | "current" | "pending" | "disabled";
}

export function getEntityNavigationSteps(
    projectId: string,
    project: {
        story?: { scenes?: unknown[] } | null;
        characters?: Array<{ referenceImage?: { isConfirmed?: boolean } | null }>;
        panels?: Array<{ imageUrl?: string | null; videoUrl?: string | null }>;
        fullMovieUrl?: string | null;
    } | null
): EntityNavigationStep[] {
    const hasStory = !!project?.story;
    const hasConfirmedRefs = project?.characters?.some((c) => c.referenceImage?.isConfirmed) ?? false;
    const allConfirmed = project?.characters?.length ? project.characters.every((c) => c.referenceImage?.isConfirmed) : false;
    const hasPanels = (project?.panels?.length ?? 0) > 0;
    const hasGeneratedPanels = project?.panels?.some((p) => p.imageUrl) ?? false;
    const hasVideos = project?.panels?.some((p) => p.videoUrl) ?? false;
    const hasFullMovie = !!project?.fullMovieUrl;

    return [
        {
            id: "story",
            title: "故事工坊",
            description: "故事·角色·场景",
            icon: "BookText",
            href: `/projects/${projectId}/story`,
            status: allConfirmed
                ? "completed"
                : hasConfirmedRefs || hasStory
                    ? "current"
                    : "current",
        },
        {
            id: "panels",
            title: "创作工坊",
            description: "分镜·视频·导出",
            icon: "LayoutGrid",
            href: `/projects/${projectId}/panels`,
            status: hasFullMovie
                ? "completed"
                : hasGeneratedPanels || hasVideos
                    ? "current"
                    : hasPanels || allConfirmed
                        ? "current"
                        : "disabled",
        },
    ];
}
