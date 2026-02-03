/**
 * Image Upload Cache
 * 
 * Simple in-memory cache for uploaded images
 * Maps image URL -> Tencent FileId
 */

import { UPLOAD_CONSTANTS } from "./constants";

interface CacheEntry {
    fileId: string;
    timestamp: number;
}

class ImageUploadCache {
    private cache = new Map<string, CacheEntry>();
    private readonly TTL_MS = UPLOAD_CONSTANTS.CACHE_TTL_MS;

    set(imageUrl: string, fileId: string): void {
        this.cache.set(imageUrl, {
            fileId,
            timestamp: Date.now(),
        });
    }

    get(imageUrl: string): string | null {
        const entry = this.cache.get(imageUrl);
        if (!entry) return null;

        // Check if expired
        if (Date.now() - entry.timestamp > this.TTL_MS) {
            this.cache.delete(imageUrl);
            return null;
        }

        return entry.fileId;
    }

    clear(): void {
        this.cache.clear();
    }
}

/**
 * Singleton instance for global cache
 */
export const imageUploadCache = new ImageUploadCache();
