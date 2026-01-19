/**
 * Sora Image Resizer
 * Utilities for resizing images to Sora's required reference image dimensions (1280x720)
 */

import { compressImage } from './compression';

// =============================================================================
// Constants
// =============================================================================

/**
 * Sora standard reference image dimensions
 */
export const SORA_REFERENCE_WIDTH = 1280;
export const SORA_REFERENCE_HEIGHT = 720;

/**
 * Default compression options for Sora reference images
 */
export const DEFAULT_SORA_OPTIONS = {
    quality: 80,
    format: 'jpeg' as const,
} as const;

// =============================================================================
// Types
// =============================================================================

/**
 * Options for resizing images to Sora reference size
 */
export interface SoraResizeOptions {
    /** JPEG quality (1-100). Default: 80 */
    quality?: number;
    /** Output format. Default: 'jpeg' */
    format?: 'jpeg' | 'png' | 'webp';
}

// =============================================================================
// Main Functions
// =============================================================================

/**
 * Resize image to Sora's standard reference image size (1280x720)
 * Uses 'cover' fit mode to ensure exact dimensions (may crop to maintain aspect ratio)
 * 
 * @param input - Image path, URL, or Buffer
 * @param options - Compression options (quality, format)
 * @returns Resized image buffer
 */
export async function resizeToSoraReference(
    input: string | Buffer,
    options: SoraResizeOptions = {}
): Promise<Buffer> {
    const finalOptions = {
        quality: options.quality ?? DEFAULT_SORA_OPTIONS.quality,
        format: options.format ?? DEFAULT_SORA_OPTIONS.format,
    };

    return compressImage(input, {
        width: SORA_REFERENCE_WIDTH,
        height: SORA_REFERENCE_HEIGHT,
        fit: 'cover', // Fill the target size, may crop edges
        quality: finalOptions.quality,
        format: finalOptions.format,
    });
}
