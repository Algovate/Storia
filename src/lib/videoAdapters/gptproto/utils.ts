/**
 * GPTProto Utility Functions
 */

import * as fs from 'node:fs';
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
 */
export async function prepareImageBlob(imagePath: string, logPrefix: string): Promise<Blob | null> {
    try {
        let imageBuffer: Buffer;

        if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
            const response = await fetch(imagePath);
            if (!response.ok) {
                console.error(`[${logPrefix}] Failed to fetch image:`, imagePath);
                return null;
            }
            imageBuffer = Buffer.from(await response.arrayBuffer());
        } else {
            let absolutePath = imagePath;
            if (imagePath.startsWith('/') && !fs.existsSync(imagePath)) {
                absolutePath = path.join(process.cwd(), 'public', imagePath);
            }

            if (!fs.existsSync(absolutePath)) {
                console.error(`[${logPrefix}] Image not found:`, absolutePath);
                return null;
            }

            imageBuffer = fs.readFileSync(absolutePath);
        }

        // Convert to JPEG and resize for better API compatibility
        try {
            const { compressImage } = await import('@/lib/image/compression');
            const processedBuffer = await compressImage(imageBuffer, {
                maxDimension: 1280,
                quality: 85, // Keeping 85 as per original logic, though 80 is fine too
                format: 'jpeg'
            });

            console.log(`[${logPrefix}] Image processed: ${imageBuffer.length} -> ${processedBuffer.length} bytes`);
            return new Blob([new Uint8Array(processedBuffer)], { type: 'image/jpeg' });
        } catch (_sharpError) {
            // Fallback if compression fails (though compressImage handles its own errors, we wrap here for safety)
            console.warn(`[${logPrefix}] Compression failed, using original image format`);
            const ext = path.extname(imagePath).toLowerCase();
            const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
            return new Blob([new Uint8Array(imageBuffer)], { type: mimeType });
        }

    } catch (error) {
        console.error(`[${logPrefix}] Failed to prepare image:`, error);
        return null;
    }
}
