import { ASPECT_RATIOS } from "@/lib/config/constants";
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
 * Calculates optimized production parameters based on strategy and target resolution.
 */
export function calculateOptimizedSpecs(
    strategy: ProductionStrategy,
    targetRes: TargetResolution,
    currentSettings: CurrentSettings
): OptimizationResult {
    // Default fallback
    const result: OptimizationResult = {
        imageResolution: "1K",
        aspectRatio: currentSettings.aspectRatio || "16:9",
        videoModel: currentSettings.videoModel || "seedance-1-5-pro", // reasonable default
        targetDuration: currentSettings.targetDuration || EPISODE_DEFAULTS.targetDuration,
        description: "Standard configuration"
    };

    // Strategy Logic
    switch (strategy) {
        case "cost-saving":
            // Focus on speed and low cost options
            // 720p works well with 1024x576 inputs (16:9)
            result.imageResolution = "1K"; // Maps to standard/low cost tiers

            // For video model, prefer faster/cheaper models if available
            // Note: specific model IDs should ideally come from constants or active models, 
            // but here we set semantic defaults that the UI can map to real IDs.
            // Using a known "fast" or standard model is better here.
            // result.videoModel = "doubao-seedance-1-0-pro-fast-251015"; // Example fast model

            result.description = "Optimized for speed and minimal cost. Perfect for drafts and social media (720p).";
            break;

        case "balanced":
            // Standard production
            result.imageResolution = "1K"; // Still 1K but maybe higher quality config if available
            result.description = "Balance between quality and generation speed. Suitable for most content (1080p).";
            break;

        case "quality":
            // Max fidelity
            result.imageResolution = "2K"; // Request higher res source images if supported
            result.description = "Maximum fidelity. Uses highest resolution source images and best video models.";
            break;
    }

    // Adjust for target resolution if specifically requested
    if (targetRes === "720p") {
        // Ensure ratio is appropriate? (User usually sets ratio, so we respect currentSettings.aspectRatio)
        // If imageResolution is "2K" but target is 720p, we might downgrade to save money
        if (strategy !== "quality") {
            result.imageResolution = "1K";
        }
    }

    return result;
}

/**
 * Helper to get readable label for strategy
 */
export function getStrategyLabel(strategy: ProductionStrategy): string {
    switch (strategy) {
        case "cost-saving": return "成本优先 (Cost Saving)";
        case "balanced": return "均衡模式 (Balanced)";
        case "quality": return "画质优先 (High Quality)";
    }
}
