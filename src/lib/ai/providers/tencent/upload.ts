// tencentcloud-sdk-nodejs import removed to prevent client-side bundling
// COS SDK is imported dynamically to prevent client-side bundling issues
// import COS from "cos-nodejs-sdk-v5";

// const VodClient = tencentcloud.vod.v20180717.Client;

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
 * Upload a base64 image to Tencent VOD using ApplyUpload -> Upload -> CommitUpload
 * @param base64Data - Base64 string of the image (stripped of data prefix)
 * @param client - Configured Tencent VOD client
 * @param appId - Tencent VOD application ID
 * @returns FileId of the uploaded image
 */
export async function uploadBase64ImageToTencentVOD(
    base64Data: string,
    client: any,
    appId: string
): Promise<string> {
    console.log(`[TencentUpload] Starting base64 upload, size: ${base64Data.length}`);

    try {
        const buffer = Buffer.from(base64Data, "base64");
        // 1. ApplyUpload
        const applyParams = {
            SubAppId: appId ? parseInt(appId, 10) : 0,
            MediaType: "png", // Changed to png as signature suggests
            MediaName: `upload_${Date.now()}.png`,
            StorageRegion: "ap-guangzhou"
        };
        console.log(`[TencentUpload] Calling ApplyUpload with params:`, JSON.stringify(applyParams));
        const applyResp = await client.ApplyUpload(applyParams);
        console.log(`[TencentUpload] ApplyUpload response:`, JSON.stringify(applyResp));
        const { StorageSignature, StoragePath, UploadAddress, VodSessionKey, TempCertificate, MediaStoragePath, StorageBucket, StorageRegion: RespStorageRegion } = applyResp;

        // Determine the key/path to use (StoragePath might be missing in some response types)
        const targetPath = StoragePath || MediaStoragePath;

        if (!targetPath) {
            throw new Error("ApplyUpload failed to return storage path");
        }

        if (UploadAddress) {
            // 2a. Upload to Address (Standard VOD Upload)
            const uploadUrl = `https://${UploadAddress}${targetPath}`;
            console.log(`[TencentUpload] Uploading to: ${uploadUrl}`);

            const uploadResp = await fetch(uploadUrl, {
                method: "PUT",
                headers: {
                    "Authorization": StorageSignature,
                    "Content-Type": "image/jpeg"
                },
                body: buffer
            });

            if (!uploadResp.ok) {
                const errText = await uploadResp.text();
                throw new Error(`Upload to storage failed: ${uploadResp.status} ${errText}`);
            }
        } else if (TempCertificate) {
            // 2b. Upload to COS (Client Upload via Temp Credentials)
            console.log(`[TencentUpload] UploadAddress missing, using COS with TempCertificate. Bucket: ${StorageBucket}, Region: ${RespStorageRegion}`);

            // Dynamically import COS SDK
            const COS = (await import("cos-nodejs-sdk-v5")).default;

            const cos = new COS({
                getAuthorization: function (options: any, callback: any) {
                    callback({
                        TmpSecretId: TempCertificate.SecretId,
                        TmpSecretKey: TempCertificate.SecretKey,
                        SecurityToken: TempCertificate.Token,
                        StartTime: TempCertificate.StartTime || Math.floor(Date.now() / 1000), // StartTime is optional/implied
                        ExpiredTime: TempCertificate.ExpiredTime,
                    });
                }
            });

            await new Promise<void>((resolve, reject) => {
                cos.putObject({
                    Bucket: StorageBucket,
                    Region: RespStorageRegion || "ap-guangzhou", // Fallback if missing, but usually present
                    Key: targetPath, // COS Key usually usually is the path, ensuring no double slash if needed. MediaStoragePath usually starts with /
                    Body: buffer,
                }, function (err: any, data: any) {
                    if (err) {
                        console.error("[TencentUpload] COS putObject error:", err);
                        reject(err);
                    } else {
                        console.log("[TencentUpload] COS putObject success:", data);
                        resolve();
                    }
                });
            });
        } else {
            throw new Error("ApplyUpload failed to return UploadAddress or TempCertificate");
        }

        // 3. CommitUpload
        const commitParams = {
            SubAppId: appId ? parseInt(appId, 10) : 0,
            VodSessionKey: VodSessionKey
        };
        const commitResp = await client.CommitUpload(commitParams);

        if (!commitResp.FileId) {
            throw new Error("CommitUpload did not return FileId");
        }

        console.log(`[TencentUpload] Successfully uploaded base64 image, FileId: ${commitResp.FileId}`);
        return commitResp.FileId;

    } catch (error: any) {
        console.error(`[TencentUpload] Failed to upload base64 image:`, error);
        throw new Error(`Failed to upload base64 image to Tencent VOD: ${error.message}`);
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
