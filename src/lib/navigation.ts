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
        characters?: Array<{ referenceImage?: { isConfirmed: boolean } | null }>;
        panels?: Array<{ imageUrl?: string | null; videoUrl?: string | null }>;
        fullMovieUrl?: string | null;
    } | null
): EntityNavigationStep[] {
    const hasStory = !!project?.story;
    const hasConfirmedRefs = project?.characters?.some((c) => c.referenceImage?.isConfirmed) ?? false;
    const hasPanels = (project?.panels?.length ?? 0) > 0;
    const hasGeneratedPanels = project?.panels?.some((p) => p.imageUrl) ?? false;
    const hasVideos = project?.panels?.some((p) => p.videoUrl) ?? false;
    const hasFullMovie = !!project?.fullMovieUrl;

    return [
        {
            id: "story",
            title: "故事",
            description: "故事内容与场景",
            icon: "BookText",
            href: `/projects/${projectId}/story`,
            status: hasStory ? "completed" : "current",
        },
        {
            id: "characters",
            title: "角色",
            description: "角色与母图",
            icon: "Users",
            href: `/projects/${projectId}/characters`,
            status: hasConfirmedRefs
                ? "completed"
                : hasStory
                    ? "current"
                    : "disabled",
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
                    : hasPanels
                        ? "current"
                        : hasConfirmedRefs
                            ? "current"
                            : "disabled",
        },
    ];
}
