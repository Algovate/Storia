/**
 * Image Loader Utilities for Video Adapters
 * Common utilities for loading images from various sources (URLs, file paths, data URIs)
 */

import * as fs from 'fs';
import * as path from 'path';

/**
 * Load image buffer from various sources (URL, file path, or data URI)
 * 
 * @param imageSource - Image source (URL, file path, or data URI)
 * @param logPrefix - Prefix for error logging
 * @returns Image buffer, or null if loading fails
 */
export async function loadImageBuffer(
    imageSource: string,
    logPrefix: string
): Promise<Buffer | null> {
    try {
        // Handle HTTP/HTTPS URLs
        if (imageSource.startsWith('http://') || imageSource.startsWith('https://')) {
            const response = await fetch(imageSource);
            if (!response.ok) {
                console.error(`[${logPrefix}] Failed to fetch image from URL: HTTP ${response.status}`);
                return null;
            }
            return Buffer.from(await response.arrayBuffer());
        }

        // Handle data URIs
        if (imageSource.startsWith('data:')) {
            const base64Data = imageSource.split(';base64,').pop();
            if (!base64Data) {
                console.error(`[${logPrefix}] Invalid data URI format`);
                return null;
            }
            return Buffer.from(base64Data, 'base64');
        }

        // Handle file paths
        let absolutePath = imageSource;
        
        // If starts with '/', try public directory first
        if (imageSource.startsWith('/')) {
            if (!fs.existsSync(imageSource)) {
                absolutePath = path.join(process.cwd(), 'public', imageSource.replace(/^\/+/, ''));
            }
        } else if (!path.isAbsolute(imageSource)) {
            // Relative path - try current directory first, then public
            if (!fs.existsSync(imageSource)) {
                absolutePath = path.join(process.cwd(), 'public', imageSource);
            }
        }

        if (!fs.existsSync(absolutePath)) {
            console.error(`[${logPrefix}] Image file not found: ${absolutePath}`);
            return null;
        }

        return fs.readFileSync(absolutePath);
    } catch (error) {
        console.error(`[${logPrefix}] Failed to load image:`, error);
        return null;
    }
}
