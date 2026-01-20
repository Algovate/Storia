/**
 * Panel Media Utilities
 * Provides backward-compatible functions to get panel media URLs
 * Prioritizes selected generation over direct Panel fields
 */

import type { Panel } from "@prisma/client";

export interface PanelWithGenerations extends Panel {
    selectedImageGeneration?: {
        imageUrl: string | null;
    } | null;
    selectedVideoGeneration?: {
        videoUrl: string | null;
        videoDuration: number | null;
        videoModel: string | null;
    } | null;
    selectedAiVideoGeneration?: {
        aiVideoUrl: string | null;
        videoDuration: number | null;
        videoModel: string | null;
    } | null;
}

/**
 * Get the current image URL for a panel
 * Priority: selectedImageGeneration.imageUrl > panel.imageUrl
 */
export function getPanelImageUrl(panel: PanelWithGenerations): string | null {
    if (panel.selectedImageGeneration?.imageUrl) {
        return panel.selectedImageGeneration.imageUrl;
    }
    return panel.imageUrl || null;
}

/**
 * Get the current video URL for a panel
 * Priority: selectedVideoGeneration.videoUrl > panel.videoUrl
 */
export function getPanelVideoUrl(panel: PanelWithGenerations): string | null {
    if (panel.selectedVideoGeneration?.videoUrl) {
        return panel.selectedVideoGeneration.videoUrl;
    }
    return panel.videoUrl || null;
}

/**
 * Get the current AI video URL for a panel
 * Priority: selectedAiVideoGeneration.aiVideoUrl > panel.aiVideoUrl
 */
export function getPanelAiVideoUrl(panel: PanelWithGenerations): string | null {
    if (panel.selectedAiVideoGeneration?.aiVideoUrl) {
        return panel.selectedAiVideoGeneration.aiVideoUrl;
    }
    return panel.aiVideoUrl || null;
}

/**
 * Get video duration from selected generation or panel
 */
export function getPanelVideoDuration(panel: PanelWithGenerations): number | null {
    if (panel.selectedVideoGeneration?.videoDuration !== null && panel.selectedVideoGeneration?.videoDuration !== undefined) {
        return panel.selectedVideoGeneration.videoDuration;
    }
    if (panel.selectedAiVideoGeneration?.videoDuration !== null && panel.selectedAiVideoGeneration?.videoDuration !== undefined) {
        return panel.selectedAiVideoGeneration.videoDuration;
    }
    return panel.videoDuration || null;
}

/**
 * Get video model from selected generation or panel
 */
export function getPanelVideoModel(panel: PanelWithGenerations): string | null {
    if (panel.selectedVideoGeneration?.videoModel) {
        return panel.selectedVideoGeneration.videoModel;
    }
    if (panel.selectedAiVideoGeneration?.videoModel) {
        return panel.selectedAiVideoGeneration.videoModel;
    }
    return panel.videoModel || null;
}

/**
 * Check if panel has a selected image generation
 */
export function hasSelectedImage(panel: PanelWithGenerations): boolean {
    return !!panel.selectedImageGenerationId || !!getPanelImageUrl(panel);
}

/**
 * Check if panel has a selected video generation
 */
export function hasSelectedVideo(panel: PanelWithGenerations): boolean {
    return !!panel.selectedVideoGenerationId || !!getPanelVideoUrl(panel);
}

/**
 * Check if panel has a selected AI video generation
 */
export function hasSelectedAiVideo(panel: PanelWithGenerations): boolean {
    return !!panel.selectedAiVideoGenerationId || !!getPanelAiVideoUrl(panel);
}
