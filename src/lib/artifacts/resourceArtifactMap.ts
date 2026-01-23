import type { ImageArtifactType, VideoArtifactType } from "@prisma/client";

export type ResourceType = "character" | "location" | "item" | "panel" | "scene" | "episode" | "series";

export interface ResourceArtifactMap {
    images: ImageArtifactType[];
    videos: VideoArtifactType[];
}

/**
 * 资源类型到制品类型的映射
 */
export const RESOURCE_ARTIFACT_MAP: Record<ResourceType, ResourceArtifactMap> = {
    character: {
        images: ["CHARACTER_REFERENCE"],
        videos: [],
    },
    location: {
        images: ["LOCATION_REFERENCE"],
        videos: [],
    },
    item: {
        images: ["ITEM_REFERENCE"],
        videos: [],
    },
    panel: {
        images: ["PANEL_IMAGE", "END_FRAME", "GRID_IMAGE"],
        videos: ["VIDEO", "AI_VIDEO"],
    },
    scene: {
        images: ["SCENE_REFERENCE"],
        videos: [],
    },
    episode: {
        images: ["EPISODE_THUMBNAIL"],
        videos: ["VIDEO", "AI_VIDEO"],
    },
    series: {
        images: ["STYLE_REFERENCE"],
        videos: [],
    },
};

/**
 * 获取资源支持的图片制品类型
 */
export function getImageArtifactTypes(resourceType: ResourceType): ImageArtifactType[] {
    return RESOURCE_ARTIFACT_MAP[resourceType]?.images || [];
}

/**
 * 获取资源支持的视频制品类型
 */
export function getVideoArtifactTypes(resourceType: ResourceType): VideoArtifactType[] {
    return RESOURCE_ARTIFACT_MAP[resourceType]?.videos || [];
}

/**
 * 检查资源是否支持图片制品
 */
export function hasImageArtifacts(resourceType: ResourceType): boolean {
    return getImageArtifactTypes(resourceType).length > 0;
}

/**
 * 检查资源是否支持视频制品
 */
export function hasVideoArtifacts(resourceType: ResourceType): boolean {
    return getVideoArtifactTypes(resourceType).length > 0;
}

/**
 * 获取资源的默认图片制品类型（如果有多个，返回第一个）
 */
export function getDefaultImageArtifactType(resourceType: ResourceType): ImageArtifactType | undefined {
    const types = getImageArtifactTypes(resourceType);
    return types[0];
}

/**
 * 获取资源的默认视频制品类型（如果有多个，返回第一个）
 */
export function getDefaultVideoArtifactType(resourceType: ResourceType): VideoArtifactType | undefined {
    const types = getVideoArtifactTypes(resourceType);
    return types[0];
}
