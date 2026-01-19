/**
 * GPTProto Utility Functions
 */

import * as path from 'node:path';
import { SIZE_MAP, DEFAULT_SIZE } from './config';

/**
 * Convert local path to public URL if PUBLIC_BASE_URL is configured
 * This is required for Reverse/V3 APIs which only accept URLs
 */
export function toPublicUrl(imagePath: string | null | undefined): string | null {
    if (!imagePath) return null;

    // Already a public URL
    if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
        return imagePath;
    }

    // Convert local path to public URL using PUBLIC_BASE_URL
    const baseUrl = process.env.PUBLIC_BASE_URL;

    if (baseUrl) {
        // Remove trailing slash from base URL
        const cleanBase = baseUrl.replace(/\/$/, '');
        // Ensure path starts with /
        const cleanPath = imagePath.startsWith('/') ? imagePath : `/${imagePath}`;
        const publicUrl = `${cleanBase}${cleanPath}`;
        console.log(`[toPublicUrl] Converted local path to public URL: ${imagePath} -> ${publicUrl}`);
        return publicUrl;
    }

    // No base URL configured, return original path
    return imagePath;
}

/**
 * Check if a path is a public URL
 */
export function isPublicUrl(imagePath: string | null | undefined): boolean {
    if (!imagePath) return false;
    return imagePath.startsWith('http://') || imagePath.startsWith('https://');
}

/**
 * Snap a value to the nearest allowed value
 */
export function snapToNearest(value: number, allowed: number[]): number {
    if (allowed.length === 0) return value;
    return allowed.reduce((prev, curr) =>
        Math.abs(curr - value) < Math.abs(prev - value) ? curr : prev
    );
}

/**
 * Map aspect ratio to API-supported size
 */
export function mapAspectRatioToSize(aspectRatio?: string): string {
    if (!aspectRatio) return DEFAULT_SIZE;
    return SIZE_MAP[aspectRatio] || DEFAULT_SIZE;
}

/**
 * Prepare image blob for upload
 * Automatically resizes to Sora's standard reference image size (1280x720)
 */
export async function prepareImageBlob(imagePath: string, logPrefix: string): Promise<Blob | null> {
    try {
        const { loadImageBuffer } = await import('../utils/imageLoader');
        const { resizeToSoraReference } = await import('@/lib/image/soraImageResizer');

        // Load image buffer
        const imageBuffer = await loadImageBuffer(imagePath, logPrefix);
        if (!imageBuffer) {
            return null;
        }

        // Resize to Sora's standard reference image size (1280x720)
        try {
            const processedBuffer = await resizeToSoraReference(imageBuffer, {
                quality: 85, // Keeping 85 as per original logic
                format: 'jpeg',
            });

            console.log(
                `[${logPrefix}] Image resized to 1280x720: ` +
                `${Math.round(imageBuffer.length / 1024)}KB -> ${Math.round(processedBuffer.length / 1024)}KB`
            );
            return new Blob([new Uint8Array(processedBuffer)], { type: 'image/jpeg' });
        } catch (error) {
            // Fallback if resize fails
            console.warn(`[${logPrefix}] Resize failed, using original image format:`, error);
            const ext = path.extname(imagePath).toLowerCase();
            const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
            return new Blob([new Uint8Array(imageBuffer)], { type: mimeType });
        }

    } catch (error) {
        console.error(`[${logPrefix}] Failed to prepare image:`, error);
        return null;
    }
}
