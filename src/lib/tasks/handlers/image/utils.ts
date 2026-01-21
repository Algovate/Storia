/**
 * Shared utilities for image generation task handlers
 */

import prisma from "@/lib/infra/db";
import { loadPublicImageAsBase64, saveImageToFile, generateThumbnail } from "@/lib/image/operations";
import { redactMetadataPrompt } from "@/lib/ai/generationSanitizer";
import type { ImageGenerationResult } from "@/lib/ai/config";
import { getStyleContext } from "@/lib/style/composer";
import type { RepresentationType } from "@/lib/style/profiles";

export const MAX_STYLE_REFERENCE_IMAGES = 5; // Limit to prevent excessive API payloads

interface StyleReferenceImageSource {
    imageUrl: string;
    thumbnailUrl?: string | null;
}

/**
 * Load and validate style reference images from episode, series or metadata
 * Priority: 1. From metadata, 2. From episode, 3. From series, 4. Legacy single image
 * 
 * @param episodeStyleReferenceImages - JSON string from episode.styleReferenceImages (new)
 * @param seriesStyleReferenceImages - JSON string from series.styleReferenceImages
 * @param metadataUrls - Optional array of URLs from task metadata
 * @param context - Context name for logging (e.g., "processCharacterRefTask")
 * @returns Array of base64-encoded image data
 */
export async function loadStyleReferenceImages(
    episodeStyleReferenceImages: string | null | undefined,
    seriesStyleReferenceImages: string | null | undefined,
    metadataUrls?: string[],
    legacyUrl?: string,
    context: string = "imageTask"
): Promise<string[]> {
    const styleReferenceImageDataArray: string[] = [];
    let styleReferenceImageUrls: string[] = [];

    // Priority: 1. Metadata (task-specific override)
    if (metadataUrls && Array.isArray(metadataUrls)) {
        styleReferenceImageUrls = metadataUrls;
    }
    // Priority: 2. Episode reference images (Episode overrides Series)
    else if (episodeStyleReferenceImages) {
        try {
            const episodeRefImages = JSON.parse(episodeStyleReferenceImages) as StyleReferenceImageSource[];
            if (episodeRefImages && episodeRefImages.length > 0) {
                styleReferenceImageUrls = episodeRefImages.map(img => img.imageUrl);
                // console.log(`[${context}] Using Episode style reference images (${styleReferenceImageUrls.length})`);
            }
        } catch (e) {
            console.error(`[${context}] Failed to parse episode styleReferenceImages:`, e);
        }
    }

    // Priority: 3. Series reference images (Fallback if no Episode images)
    // Only verify series images if we haven't found any yet
    if (styleReferenceImageUrls.length === 0 && seriesStyleReferenceImages) {
        try {
            const seriesRefImages = JSON.parse(seriesStyleReferenceImages) as StyleReferenceImageSource[];
            if (seriesRefImages && seriesRefImages.length > 0) {
                styleReferenceImageUrls = seriesRefImages.map(img => img.imageUrl);
            }
        } catch (e) {
            console.error(`[${context}] Failed to parse series styleReferenceImages:`, e);
            // Continue without style references rather than failing the entire task
        }
    }

    // Priority: 4. Legacy single image (Backward compatibility)
    if (styleReferenceImageUrls.length === 0 && legacyUrl) {
        styleReferenceImageUrls = [legacyUrl];
    }

    // Validate and limit number of reference images
    const validRefImageUrls = styleReferenceImageUrls
        .filter(url => {
            // Validate URL format
            if (!url || typeof url !== 'string') {
                console.warn(`[${context}] Invalid style reference image URL: ${url}`);
                return false;
            }
            // Only accept public URLs (starting with /)
            if (!url.startsWith('/')) {
                console.warn(`[${context}] Style reference image URL must be a public path: ${url}`);
                return false;
            }
            return true;
        })
        .slice(0, MAX_STYLE_REFERENCE_IMAGES); // Limit to prevent excessive payloads

    if (validRefImageUrls.length < styleReferenceImageUrls.length) {
        console.warn(`[${context}] Filtered ${styleReferenceImageUrls.length - validRefImageUrls.length} invalid style reference images. Using ${validRefImageUrls.length} valid image(s).`);
    }

    // Load all valid reference images as base64
    for (const url of validRefImageUrls) {
        try {
            const base64Data = await loadPublicImageAsBase64(url);
            if (base64Data) {
                styleReferenceImageDataArray.push(base64Data);
            } else {
                console.warn(`[${context}] Failed to load style reference image: ${url}`);
            }
        } catch (error) {
            console.error(`[${context}] Error loading style reference image ${url}:`, error);
            // Continue with other images even if one fails
        }
    }

    if (styleReferenceImageDataArray.length === 0 && validRefImageUrls.length > 0) {
        console.warn(`[${context}] No style reference images could be loaded, but ${validRefImageUrls.length} valid URL(s) were provided. Generation will continue without style references.`);
    }

    return styleReferenceImageDataArray;
}

/**
 * Check if a task has been cancelled
 * @param taskId - The task ID to check
 * @returns true if task is cancelled, false otherwise
 */
export async function isTaskCancelled(taskId: string): Promise<boolean> {
    const task = await prisma.asyncTask.findUnique({
        where: { id: taskId },
        select: { status: true }
    });
    return (task?.status as string) === "CANCELLED";
}

/**
 * Save image and generate thumbnail
 * @param imageData - Base64 image data
 * @param resourceId - Resource ID for filename (e.g., characterId, sceneId, itemId)
 * @param prefix - Filename prefix (e.g., "ref_", "item_", "scene_ref_")
 * @param context - Context name for logging
 * @returns Object with savedImageUrl and thumbnailUrl
 */
export async function saveImageWithThumbnail(
    imageData: string,
    resourceId: string,
    prefix: string,
    context: string = "imageTask"
): Promise<{ savedImageUrl: string; thumbnailUrl: string | null }> {
    const filename = `${prefix}${resourceId}_${Date.now()}.png`;
    const savedImageUrl = await saveImageToFile(imageData, filename);

    // Generate thumbnail (use 16:9 aspect ratio to match display containers)
    let thumbnailUrl: string | null = null;
    try {
        thumbnailUrl = await generateThumbnail(imageData, filename, "public/images", 400, 300);
    } catch (e) {
        console.error(`[${context}] Thumbnail generation failed:`, e);
    }

    return { savedImageUrl, thumbnailUrl };
}

/**
 * Complete a successful image generation task
 * Updates task status and emits socket event
 * @param taskId - Task ID
 * @param episodeId - Episode ID
 * @param resultUrl - URL of the generated image
 * @param metadata - Task metadata to save (will be redacted)
 * @param panelId - Optional panel ID (null for episode-level tasks)
 */
export async function completeImageTask(
    taskId: string,
    episodeId: string | null,
    resultUrl: string,
    metadata: Record<string, unknown>,
    panelId: string | null = null
): Promise<void> {
    // Update task status
    const redactedMetadata = redactMetadataPrompt(metadata);
    await prisma.asyncTask.update({
        where: { id: taskId },
        data: {
            status: "SUCCEEDED",
            progress: 100,
            resultUrl,
            metadata: JSON.stringify(redactedMetadata),
        },
    });

    // Emit socket event
    try {
        const { emitTaskComplete } = await import("@/lib/ws");
        if (episodeId) {
            emitTaskComplete({
                taskId,
                episodeId,
                panelId,
                status: "SUCCEEDED",
                resultUrl,
            });
        }
    } catch {
        // Ignore socket errors
    }
}

/**
 * Standard series select fields for episode queries in image generation tasks
 */
export const EPISODE_SERIES_SELECT = {
    colorPalette: true,
    lightingStyle: true,
    textureStyle: true,
    globalNegativePrompt: true,
    styleReferenceImages: true,
    styleLocks: true, // Added: support for style locks
    stylePreset: true, // Added: needed for style context resolution
    styleDetail: true, // Added: needed for style context resolution
    cinematicStyle: true, // Added: needed for style context resolution
    toneGuideline: true, // Added: needed for style context resolution
} as const;

/**
 * Handle resource not found error - update task and return failure result
 * @param taskId - Task ID
 * @param resourceType - Type of resource (e.g., "Scene", "Character", "Item", "Location", "Panel")
 * @param resourceId - Resource ID that was not found
 * @param context - Context name for logging (e.g., "processSceneGenerationTask")
 * @returns Failure result object
 */
export async function handleResourceNotFound(
    taskId: string,
    resourceType: string,
    resourceId: string,
    context: string
): Promise<{ taskId: string; status: "FAILED"; error: string; updated: true }> {
    console.warn(`[${context}] ${resourceType} ${resourceId} not found, aborting task`);
    await prisma.asyncTask.update({
        where: { id: taskId },
        data: { status: "FAILED", error: `${resourceType} not found (deleted)` },
    });
    return { taskId, status: "FAILED", error: `${resourceType} not found`, updated: true };
}

/**
 * Load episode with series data for image generation tasks
 * @param episodeId - Episode ID
 * @param additionalSeriesFields - Optional additional series fields to include (e.g., { imageGenModel: true })
 * @param context - Context name for error messages (e.g., "Scene generation")
 * @returns Episode with series data
 * @throws Error if episode not found
 */
export async function loadEpisodeWithSeries(
    episodeId: string | null,
    additionalSeriesFields?: Record<string, boolean>,
    context: string = "image generation"
) {
    const episode = await prisma.episode.findUnique({
        where: { id: episodeId || "" },
        include: {
            series: {
                select: {
                    ...EPISODE_SERIES_SELECT,
                    ...(additionalSeriesFields || {}),
                },
            },
        },
    });
    if (!episode) {
        throw new Error(`Episode not found for ${context}`);
    }
    return episode;
}

/**
 * Get style context from episode with series data
 * Supports style locks: locked fields are forced to use series values
 * @param episode - Episode with representationType, stylePreset, styleDetail, and series data
 * @returns Style context object
 */
export function getEpisodeStyleContext(episode: {
    representationType: string | null;
    stylePreset: string | null;
    styleDetail: string | null;
    globalNegativePrompt?: string | null;
    colorPalette?: unknown;
    lightingStyle?: string | null;
    textureStyle?: string | null;
    cinematicStyle?: string | null;
    toneGuideline?: string | null;
    series?: {
        styleLocks?: string | null;
        stylePreset?: string | null;
        styleDetail?: string | null;
        globalNegativePrompt?: string | null;
        colorPalette?: unknown;
        lightingStyle?: string | null;
        textureStyle?: string | null;
        cinematicStyle?: string | null;
        toneGuideline?: string | null;
    } | null;
}) {
    // Helper to convert colorPalette (unknown) to string | null
    const normalizeColorPalette = (value: unknown): string | null => {
        if (value === null || value === undefined) return null;
        if (typeof value === "string") return value;
        // If it's a JSON object, stringify it
        try {
            return JSON.stringify(value);
        } catch {
            return null;
        }
    };

    return getStyleContext({
        representationType: (episode.representationType ?? "illustration") as RepresentationType,
        stylePreset: episode.stylePreset ?? null,
        styleDetail: episode.styleDetail ?? null,
        globalNegativePrompt: episode.globalNegativePrompt ?? null,
        colorPalette: normalizeColorPalette(episode.colorPalette),
        lightingStyle: episode.lightingStyle ?? null,
        textureStyle: episode.textureStyle ?? null,
        cinematicStyle: episode.cinematicStyle ?? null,
        toneGuideline: episode.toneGuideline ?? null,
        series: episode.series ? {
            styleLocks: episode.series.styleLocks ?? null,
            stylePreset: episode.series.stylePreset ?? null,
            styleDetail: episode.series.styleDetail ?? null,
            globalNegativePrompt: episode.series.globalNegativePrompt ?? null,
            colorPalette: normalizeColorPalette(episode.series.colorPalette),
            lightingStyle: episode.series.lightingStyle ?? null,
            textureStyle: episode.series.textureStyle ?? null,
            cinematicStyle: episode.series.cinematicStyle ?? null,
            toneGuideline: episode.series.toneGuideline ?? null,
        } : null,
    });
}
