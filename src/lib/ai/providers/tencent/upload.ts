import * as tencentcloud from "tencentcloud-sdk-nodejs";

const VodClient = tencentcloud.vod.v20180717.Client;

/**
 * Upload an image to Tencent VOD from a URL using PullUpload API
 * @param imageUrl - Public URL of the image to upload
 * @param client - Configured Tencent VOD client
 * @param appId - Tencent VOD application ID
 * @returns FileId of the uploaded image
 */
export async function uploadImageToTencentVOD(
    imageUrl: string,
    client: any,
    appId: string
): Promise<string> {
    console.log(`[TencentUpload] Starting upload for image: ${imageUrl.substring(0, 100)}`);

    try {
        // Use PullUpload API to pull image from URL
        const params = {
            SubAppId: appId ? parseInt(appId, 10) : 0,
            MediaUrl: imageUrl,
            MediaType: inferMediaType(imageUrl),
        };

        const response = await client.PullUpload(params);

        if (!response.FileId) {
            throw new Error("PullUpload did not return a FileId");
        }

        console.log(`[TencentUpload] Successfully uploaded image, FileId: ${response.FileId}`);
        return response.FileId;
    } catch (error: any) {
        console.error(`[TencentUpload] Failed to upload image:`, error);
        throw new Error(`Failed to upload image to Tencent VOD: ${error.message}`);
    }
}

/**
 * Infer media type from URL
 */
function inferMediaType(url: string): string {
    const extension = url.split('.').pop()?.toLowerCase().split('?')[0];

    switch (extension) {
        case 'jpg':
        case 'jpeg':
            return 'jpg';
        case 'png':
            return 'png';
        case 'gif':
            return 'gif';
        case 'webp':
            return 'webp';
        default:
            return 'jpg'; // Default fallback
    }
}

/**
 * Simple in-memory cache for uploaded images
 * Maps image URL -> FileId
 */
class ImageUploadCache {
    private cache = new Map<string, { fileId: string; timestamp: number }>();
    private readonly TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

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

export const imageUploadCache = new ImageUploadCache();
