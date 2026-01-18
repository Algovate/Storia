/**
 * Shared utilities for CLI actions
 */

import prisma from '@/lib/infra/db';
import { saveImageToFile, getImageFilePath } from '@/lib/image/operations';

export interface SavedImageInfo {
    url: string;
    absolutePath: string;
    fileSizeMB: string;
}

/**
 * Saves an image to file and returns file information
 */
export async function saveImageWithInfo(
    imageData: string,
    filename: string
): Promise<SavedImageInfo> {
    const url = await saveImageToFile(imageData, filename);
    const absolutePath = getImageFilePath(url);

    // Get file size for logging
    const fs = await import('node:fs');
    const stats = fs.statSync(absolutePath);
    const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2);

    return { url, absolutePath, fileSizeMB };
}

/**
 * Saves panel image and updates the panel in the database
 */
export async function savePanelImage(
    imageData: string,
    panelId: string,
    filename: string
): Promise<SavedImageInfo> {
    const savedImage = await saveImageWithInfo(imageData, filename);
    
    await prisma.panel.update({
        where: { id: panelId },
        data: { imageUrl: savedImage.url },
    });

    return savedImage;
}

/**
 * Formats elapsed time from start timestamp
 */
export function formatElapsedTime(startTime: number): string {
    return ((Date.now() - startTime) / 1000).toFixed(1);
}

/**
 * Extracts error message safely without leaking sensitive data
 */
export function extractErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

/**
 * Helper function to log image generation API calls
 * Centralizes the common logging logic for image generation
 */
export async function logImageGenerationApiCall(
    episodeId: string,
    panelId: string | undefined,
    model: string | undefined,
    aspectRatio: string,
    result: {
        prompt?: string;
        imageData?: string;
        mimeType?: string;
        error?: string;
        referenceImages?: Array<{ data: string; mimeType: string; label: string }>;
    },
    referenceImages?: Array<{ data: string; mimeType: string; label: string }>,
    verbose?: (message: string) => void
): Promise<void> {
    if (!result) return;

    const { logImageApiCall } = await import('@/lib/cli/utils/apiLogger');
    const { resolveModelProvider } = await import('@/lib/ai/modelRegistry');

    const targetModel = model || 'default';
    const modelInfo = resolveModelProvider(targetModel);

    const logPath = await logImageApiCall(
        episodeId,
        panelId,
        targetModel,
        modelInfo.providerId,
        {
            prompt: result.prompt || '',
            model: targetModel,
            aspectRatio,
            referenceImages: result.referenceImages || referenceImages
        },
        {
            imageData: result.imageData,
            mimeType: result.mimeType,
            error: result.error
        }
    );

    if (logPath && verbose) {
        verbose(`API log saved to: ${logPath}`);
    }
}

/**
 * Helper function to log video generation API calls
 * Centralizes the common logging logic for video generation
 */
export async function logVideoGenerationApiCall(
    episodeId: string,
    panelId: string | undefined,
    model: string,
    provider: string | undefined,
    request: {
        prompt?: string;
        model?: string;
        duration?: number;
        size?: string;
        startImage?: string;
        endImage?: string;
        parameters?: unknown;
        [key: string]: unknown;
    },
    response: {
        success: boolean;
        taskId?: string;
        assetUrl?: string;
        videoUrl?: string;
        error?: string;
        progress?: number;
        metadata?: unknown;
        [key: string]: unknown;
    },
    verbose?: (message: string) => void
): Promise<void> {
    const { logVideoApiCall } = await import('@/lib/cli/utils/apiLogger');

    const logPath = await logVideoApiCall(
        episodeId,
        panelId,
        model,
        provider,
        request,
        response
    );

    if (logPath && verbose) {
        verbose(`API log saved to: ${logPath}`);
    }
}
