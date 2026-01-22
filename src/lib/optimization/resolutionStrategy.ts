import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";

export type ProductionStrategy = "cost-saving" | "balanced" | "quality";
export type TargetResolution = "720p" | "1080p" | "4k";

export interface OptimizationResult {
    imageResolution: string; // "1K" | "2K" | "4K" or specific resolution map key
    aspectRatio: string;
    videoModel: string;
    targetDuration: number;
    description: string;
}

export interface CurrentSettings {
    aspectRatio: string;
    videoModel?: string;
    targetDuration?: number;
}

/**
 * 根据策略和目标分辨率计算优化配置。
 */
export function calculateOptimizedSpecs(
    strategy: ProductionStrategy,
    targetRes: TargetResolution,
    currentSettings: CurrentSettings
): OptimizationResult {
    const result: OptimizationResult = {
        imageResolution: "1K",
        aspectRatio: currentSettings.aspectRatio || "16:9",
        videoModel: currentSettings.videoModel || "seedance-1-5-pro",
        targetDuration: currentSettings.targetDuration || EPISODE_DEFAULTS.targetDuration,
        description: "标准配置",
    };

    switch (strategy) {
        case "cost-saving":
            result.imageResolution = "1K";
            result.description = "为速度与成本优化，适合草稿与社媒发布（720p）。";
            break;

        case "balanced":
            result.imageResolution = "1K";
            result.description = "在质量与生成速度间保持平衡，适合大多数内容（1080p）。";
            break;

        case "quality":
            result.imageResolution = "2K";
            result.description = "画质优先，使用更高分辨率素材和更优模型。";
            break;
    }

    if (targetRes === "720p") {
        if (strategy !== "quality") {
            result.imageResolution = "1K";
        }
    }

    return result;
}

/**
 * 获取优化策略的展示名称。
 */
export function getStrategyLabel(strategy: ProductionStrategy): string {
    switch (strategy) {
        case "cost-saving":
            return "成本优先";
        case "balanced":
            return "均衡模式";
        case "quality":
            return "画质优先";
    }
}
