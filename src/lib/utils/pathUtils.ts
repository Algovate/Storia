/**
 * Frontend path validation and conversion utilities
 * 
 * These functions help ensure video/image URLs are in the correct format
 * for browser consumption (public URLs or remote URLs, not absolute filesystem paths).
 */

/**
 * Checks if a path is an absolute filesystem path
 * (e.g., /Users/..., /home/..., C:\...)
 */
export function isAbsolutePath(path: string): boolean {
    if (!path) return false;
    
    // Check for Unix/Mac absolute paths
    if (path.startsWith('/') && !path.startsWith('//')) {
        // Check if it looks like a filesystem path (contains common directory patterns)
        // Public URLs like /video/... are fine, but /Users/... or /home/... are not
        const absolutePathPatterns = [
            /^\/Users\//,
            /^\/home\//,
            /^\/var\//,
            /^\/tmp\//,
            /^\/opt\//,
            /^\/usr\//,
            /^[A-Z]:\\/, // Windows absolute paths
        ];
        
        return absolutePathPatterns.some(pattern => pattern.test(path));
    }
    
    // Windows absolute paths (C:\, D:\, etc.)
    if (/^[A-Za-z]:\\/.test(path)) {
        return true;
    }
    
    return false;
}

/**
 * Converts an absolute filesystem path to a public URL
 * This is a frontend-safe version that doesn't require filesystem access
 */
export function convertToPublicUrlFrontend(path: string): string {
    if (!path) return path;
    
    // If it's already a remote URL, return as-is
    if (path.startsWith('http://') || path.startsWith('https://')) {
        return path;
    }
    
    // If it's already a public URL (starts with /), return as-is
    if (path.startsWith('/') && !isAbsolutePath(path)) {
        return path;
    }
    
    // If it's an absolute path, try to extract the public part
    if (isAbsolutePath(path)) {
        // Try to find the 'public' directory in the path
        const publicIndex = path.indexOf('/public/');
        if (publicIndex !== -1) {
            // Extract everything after /public/
            const publicPath = path.substring(publicIndex + '/public'.length);
            return publicPath.startsWith('/') ? publicPath : `/${publicPath}`;
        }
        
        // If we can't find /public/, try to extract a relative path
        // This is a fallback and may not work in all cases
        console.warn(`[convertToPublicUrlFrontend] Unable to convert absolute path to public URL: ${path}`);
        return path; // Return as-is, browser will try to load it (will likely 404)
    }
    
    // If it's a relative path, assume it's already a public URL
    return path.startsWith('/') ? path : `/${path}`;
}

/**
 * Validates and normalizes a video/image URL for frontend use
 * Returns a safe URL that can be used in <video>, <img>, or <a> tags
 */
export function normalizeMediaUrl(url: string | null | undefined): string | null {
    if (!url) return null;
    
    // Convert absolute paths to public URLs
    if (isAbsolutePath(url)) {
        return convertToPublicUrlFrontend(url);
    }
    
    // Return as-is if it's already a valid URL
    return url;
}
