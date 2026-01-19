/**
 * Resolution Utilities
 * Helper functions for parsing, validating, and adjusting image resolutions
 */

/**
 * Parsed resolution dimensions
 */
export interface ResolutionDimensions {
    width: number;
    height: number;
}

/**
 * Parse resolution string to width and height
 * 
 * @param resolution - Resolution string (e.g., "1280x720")
 * @returns Object with width and height, or null if invalid
 */
export function parseResolution(resolution: string): ResolutionDimensions | null {
    const match = resolution.match(/^(\d+)x(\d+)$/);
    if (!match) return null;
    
    const width = parseInt(match[1], 10);
    const height = parseInt(match[2], 10);
    
    if (Number.isNaN(width) || Number.isNaN(height) || width <= 0 || height <= 0) {
        return null;
    }
    
    return { width, height };
}

/**
 * Calculate pixel count from resolution string
 * 
 * @param resolution - Resolution string (e.g., "1280x720")
 * @returns Pixel count, or 0 if invalid
 */
export function getPixelCount(resolution: string): number {
    const parsed = parseResolution(resolution);
    if (!parsed) return 0;
    return parsed.width * parsed.height;
}

/**
 * Scale resolution to meet minimum pixel requirement while maintaining aspect ratio
 * 
 * @param resolution - Current resolution string (e.g., "1280x720")
 * @param minPixels - Minimum pixel requirement
 * @returns Adjusted resolution string (or original if already meets requirement)
 */
export function scaleResolutionToMinPixels(resolution: string, minPixels: number): string {
    const parsed = parseResolution(resolution);
    if (!parsed) {
        return resolution; // Return original if invalid
    }
    
    const currentPixels = parsed.width * parsed.height;
    if (currentPixels >= minPixels) {
        return resolution; // Already meets requirement
    }
    
    // Calculate scale factor to meet minimum pixels
    // Using square root to maintain aspect ratio (area scales by factor^2)
    const scaleFactor = Math.sqrt(minPixels / currentPixels);
    const newWidth = Math.round(parsed.width * scaleFactor);
    const newHeight = Math.round(parsed.height * scaleFactor);
    
    return `${newWidth}x${newHeight}`;
}

/**
 * Format resolution dimensions as string
 * 
 * @param dimensions - Resolution dimensions
 * @returns Formatted resolution string (e.g., "1280x720")
 */
export function formatResolution(dimensions: ResolutionDimensions): string {
    return `${dimensions.width}x${dimensions.height}`;
}
