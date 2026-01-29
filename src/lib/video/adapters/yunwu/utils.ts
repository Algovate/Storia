/**
 * Shared utilities for Yunwu API adapters
 */

import * as path from 'path';

/**
 * Prepare image for Yunwu API
 * Accepts: HTTPS URLs or data URIs
 * Converts local file paths to data URIs
 */
export async function prepareImageForYunwu(imagePath: string, adapterName: string): Promise<string> {
    // If already a data URI, return as-is
    if (imagePath.startsWith('data:')) {
        return imagePath;
    }

    // If HTTPS URL, return as-is
    if (imagePath.startsWith('https://')) {
        return imagePath;
    }

    // If local path, convert to data URI
    if (imagePath.startsWith('/') || imagePath.startsWith('file://')) {
        const fs = await import('fs').catch(() => null);
        if (!fs) {
            throw new Error(`[${adapterName}] Cannot read local files in browser environment`);
        }

        const filePath = imagePath.startsWith('file://')
            ? imagePath.replace('file://', '')
            : path.resolve(process.cwd(), 'public', imagePath.replace(/^\/+/, ''));

        if (!fs.existsSync(filePath)) {
            throw new Error(`[${adapterName}] Image file not found: ${filePath}`);
        }

        const buffer = fs.readFileSync(filePath);
        const base64 = buffer.toString('base64');

        // Determine MIME type from extension
        const ext = path.extname(filePath).toLowerCase();
        const mimeType = ext === '.png' ? 'image/png'
            : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg'
                : ext === '.webp' ? 'image/webp'
                    : 'image/jpeg'; // default

        return `data:${mimeType};base64,${base64}`;
    }

    throw new Error(`[${adapterName}] Unsupported image path format: ${imagePath}`);
}

/**
 * Get Yunwu API key from environment
 */
export function getYunwuApiKey(): string {
    const apiKey = process.env.YUNWU_API_KEY;
    if (!apiKey) {
        throw new Error('YUNWU_API_KEY environment variable not set');
    }
    return apiKey;
}

/**
 * Truncate image data for logging
 */
export function truncateImageForLog(imageData: string, maxLength: number = 100): string {
    if (imageData.length <= maxLength) {
        return imageData;
    }
    return `${imageData.substring(0, 50)}... [truncated ${imageData.length} chars]`;
}

/**
 * Parse Yunwu API task status
 * Maps various status strings to standardized format
 */
export function parseYunwuStatus(statusData: {
    status?: string;
    state?: string;
    progress?: number;
    video_url?: string;
    video?: string;
    output?: string;
    original_video_url?: string;
    error_message?: string;
    error?: string;
    fail_reason?: string;
}): {
    status: 'pending' | 'processing' | 'completed' | 'failed';
    progress: number;
    assetUrl?: string;
    error?: string;
} {
    const statusString = (statusData.status || statusData.state || '').toLowerCase();

    let status: 'pending' | 'processing' | 'completed' | 'failed' = 'processing';
    let progress = 0;
    let assetUrl: string | undefined;
    let errorMessage: string | undefined;

    switch (statusString) {
        case 'pending':
        case 'queued':
            status = 'pending';
            progress = 10;
            break;
        case 'processing':
        case 'running':
            status = 'processing';
            progress = statusData.progress || 50;
            break;
        case 'success':
        case 'succeeded':
        case 'completed':
            status = 'completed';
            progress = 100;
            // Try multiple possible video URL fields
            assetUrl = statusData.video_url || statusData.video || statusData.output || statusData.original_video_url;
            if (!assetUrl) {
                // No video URL found, treat as failed
                status = 'failed';
                errorMessage = 'Completed but no video URL found';
            }
            break;
        case 'failed':
        case 'failure':
            status = 'failed';
            errorMessage = statusData.error_message || statusData.error || statusData.fail_reason || 'Generation failed';
            break;
        default:
            // Unknown status, treat as processing
            status = 'processing';
            progress = 25;
    }

    return {
        status,
        progress,
        assetUrl,
        error: errorMessage,
    };
}
