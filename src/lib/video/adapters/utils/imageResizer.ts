/**
 * Image Resizer Utilities for Video Adapters
 * Common utilities for resizing reference images to Sora's standard size
 */

import { 
    resizeToSoraReference, 
    type SoraResizeOptions,
    DEFAULT_SORA_OPTIONS 
} from '@/lib/image/soraImageResizer';
import type { ImageInfo } from '@/lib/cli/utils/videoRequestLogger';

// =============================================================================
// Types
// =============================================================================

/**
 * Result of image resizing operation
 */
export interface ResizeResult {
    buffer: Buffer;
    info: ImageInfo;
}

/**
 * Resize image buffer to Sora reference size with error handling
 * 
 * @param buffer - Original image buffer
 * @param imageInfo - Base image info (will be updated with new size)
 * @param adapterName - Adapter name for error logging
 * @param options - Resize options
 * @returns Resized image result, or original if resize fails
 */
export async function resizeImageBufferToSora(
    buffer: Buffer,
    imageInfo: Omit<ImageInfo, 'size' | 'mimeType'>,
    adapterName: string,
    options: SoraResizeOptions = {}
): Promise<ResizeResult> {
    try {
        const resizedBuffer = await resizeToSoraReference(buffer, {
            quality: options.quality ?? DEFAULT_SORA_OPTIONS.quality,
            format: options.format ?? DEFAULT_SORA_OPTIONS.format,
        });

        return {
            buffer: resizedBuffer,
            info: {
                ...imageInfo,
                size: resizedBuffer.length,
                mimeType: 'image/jpeg',
            },
        };
    } catch (error) {
        console.error(
            `[${adapterName}] Failed to resize image to Sora reference size, using original:`,
            error
        );
        
        // Fallback to original buffer
        return {
            buffer,
            info: {
                ...imageInfo,
                size: buffer.length,
                mimeType: imageInfo.mimeType || 'image/jpeg',
            },
        };
    }
}
