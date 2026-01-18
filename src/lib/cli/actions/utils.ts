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
