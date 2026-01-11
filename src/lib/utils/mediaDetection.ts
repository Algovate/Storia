/**
 * Media URL detection and type utilities for audit logs
 */

export type MediaType = 'image' | 'video' | 'audio' | 'unknown';

// Common field names that typically contain media URLs
const MEDIA_FIELD_NAMES = [
    'url',
    'imageUrl',
    'videoUrl',
    'audioUrl',
    'resultUrl',
    'outputUrl',
    'fileUrl',
    'path',
    'src',
];

// Regex patterns for detecting media URLs
const MEDIA_PATTERNS = {
    image: /\.(jpg|jpeg|png|gif|webp|svg|bmp)(\?.*)?$/i,
    video: /\.(mp4|webm|mov|avi|mkv)(\?.*)?$/i,
    audio: /\.(mp3|wav|ogg|m4a|flac)(\?.*)?$/i,
    imageWithProtocol: /^https?:\/\/.+\.(jpg|jpeg|png|gif|webp|svg|bmp)/i,
    videoWithProtocol: /^https?:\/\/.+\.(mp4|webm|mov|avi|mkv)/i,
    audioWithProtocol: /^https?:\/\/.+\.(mp3|wav|ogg|m4a|flac)/i,
    videoPath: /\/generated_videos\//,
    audioPath: /\/audio\//,
    imagePath: /\/images\//,
};

/**
 * Check if a string is a valid media URL
 */
export function isMediaUrl(str: string): boolean {
    if (!str || typeof str !== 'string') return false;

    return Object.values(MEDIA_PATTERNS).some(pattern => pattern.test(str));
}

/**
 * Determine the media type from a URL
 */
export function getMediaType(url: string): MediaType {
    if (!url) return 'unknown';

    if (MEDIA_PATTERNS.image.test(url) || MEDIA_PATTERNS.imageWithProtocol.test(url) || MEDIA_PATTERNS.imagePath.test(url)) {
        return 'image';
    }

    if (MEDIA_PATTERNS.video.test(url) || MEDIA_PATTERNS.videoWithProtocol.test(url) || MEDIA_PATTERNS.videoPath.test(url)) {
        return 'video';
    }

    if (MEDIA_PATTERNS.audio.test(url) || MEDIA_PATTERNS.audioWithProtocol.test(url) || MEDIA_PATTERNS.audioPath.test(url)) {
        return 'audio';
    }

    return 'unknown';
}

/**
 * Extract all media URLs from data (supports nested objects and arrays)
 */
export function extractMediaUrls(data: any): string[] {
    const urls: string[] = [];

    if (!data) return urls;

    // Parse string data to object if needed
    let parsedData = data;
    if (typeof data === 'string') {
        try {
            parsedData = JSON.parse(data);
        } catch {
            // If it's a plain URL string
            if (isMediaUrl(data)) {
                urls.push(data);
            }
            return urls;
        }
    }

    // Recursive function to find URLs in nested objects
    const findUrls = (obj: any) => {
        if (typeof obj === 'string' && isMediaUrl(obj)) {
            urls.push(obj);
        } else if (Array.isArray(obj)) {
            obj.forEach(item => findUrls(item));
        } else if (obj && typeof obj === 'object') {
            Object.keys(obj).forEach(key => {
                if (MEDIA_FIELD_NAMES.includes(key) && typeof obj[key] === 'string' && isMediaUrl(obj[key])) {
                    urls.push(obj[key]);
                } else {
                    findUrls(obj[key]);
                }
            });
        }
    };

    findUrls(parsedData);
    return [...new Set(urls)]; // Remove duplicates
}

/**
 * Get filename from URL
 */
export function getFilenameFromUrl(url: string): string {
    return url.split('/').pop() || url;
}
