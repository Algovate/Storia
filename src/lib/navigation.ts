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
    } | null
): EntityNavigationStep[] {
    const hasStory = !!project?.story;
    const hasConfirmedRefs = project?.characters?.some((c) => c.referenceImage?.isConfirmed) ?? false;
    const hasPanels = (project?.panels?.length ?? 0) > 0;
    const hasGeneratedPanels = project?.panels?.some((p) => p.imageUrl) ?? false;
    const hasVideos = project?.panels?.some((p) => p.videoUrl) ?? false;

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
            title: "漫画格",
            description: "分镜与生成",
            icon: "LayoutGrid",
            href: `/projects/${projectId}/panels`,
            status: hasGeneratedPanels
                ? "completed"
                : hasPanels
                    ? "current"
                    : hasConfirmedRefs
                        ? "current"
                        : "disabled",
        },
        {
            id: "video",
            title: "视频",
            description: "剪辑与配置",
            icon: "Clapperboard",
            href: `/projects/${projectId}/video`,
            status: hasVideos
                ? "completed"
                : hasGeneratedPanels
                    ? "current"
                    : "disabled",
        },
        {
            id: "export",
            title: "导出",
            description: "下载作品",
            icon: "Download",
            href: `/projects/${projectId}/export`,
            status: hasVideos ? "current" : "disabled",
        },
    ];
}

