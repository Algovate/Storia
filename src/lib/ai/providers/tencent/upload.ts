// tencentcloud-sdk-nodejs import removed to prevent client-side bundling
// COS SDK is imported dynamically to prevent client-side bundling issues

/**
 * Tencent VOD API Response Types
 */
interface TempCertificate {
    SecretId: string;
    SecretKey: string;
    Token: string;
    StartTime?: number;
    ExpiredTime: number;
}

interface ApplyUploadResponse {
    StorageSignature?: string;
    StoragePath?: string;
    UploadAddress?: string;
    VodSessionKey: string;
    TempCertificate?: TempCertificate;
    MediaStoragePath?: string;
    StorageBucket?: string;
    StorageRegion?: string;
}

interface PullUploadResponse {
    FileId: string;
}

interface CommitUploadResponse {
    FileId: string;
}

/**
 * Upload buffer to Tencent COS using temporary credentials
 */
async function uploadToCOS(
    buffer: Buffer,
    certificate: TempCertificate,
    bucket: string,
    region: string,
    path: string
): Promise<void> {
    console.log(`[TencentUpload] Uploading to COS. Bucket: ${bucket}, Region: ${region}`);

    const COS = (await import("cos-nodejs-sdk-v5")).default;

    const cos = new COS({
        getAuthorization: function (options: any, callback: any) {
            callback({
                TmpSecretId: certificate.SecretId,
                TmpSecretKey: certificate.SecretKey,
                SecurityToken: certificate.Token,
                StartTime: certificate.StartTime || Math.floor(Date.now() / 1000),
                ExpiredTime: certificate.ExpiredTime,
            });
        }
    });

    await new Promise<void>((resolve, reject) => {
        cos.putObject({
            Bucket: bucket,
            Region: region,
            Key: path,
            Body: buffer,
        }, function (err: any, data: any) {
            if (err) {
                console.error("[TencentUpload] COS putObject error:", err);
                reject(new Error(`COS upload failed: ${err.message}`));
            } else {
                console.log("[TencentUpload] COS putObject success:", data);
                resolve();
            }
        });
    });
}

/**
 * Upload buffer to Tencent VOD storage via direct URL
 */
async function uploadToVODStorage(
    buffer: Buffer,
    uploadUrl: string,
    signature: string
): Promise<void> {
    console.log(`[TencentUpload] Uploading to VOD storage: ${uploadUrl}`);

    const response = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
            "Authorization": signature,
            "Content-Type": "image/jpeg"
        },
        body: new Uint8Array(buffer) // Convert Buffer to Uint8Array for fetch compatibility
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`VOD storage upload failed: ${response.status} ${errText}`);
    }
}

/**
 * Validate ApplyUpload response and extract storage path
 */
function validateApplyUploadResponse(response: ApplyUploadResponse): string {
    const targetPath = response.StoragePath || response.MediaStoragePath;

    if (!targetPath) {
        throw new Error("ApplyUpload failed to return storage path");
    }

    if (!response.UploadAddress && !response.TempCertificate) {
        throw new Error("ApplyUpload must return UploadAddress or TempCertificate");
    }

    return targetPath;
}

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

        // Step 1: Apply for upload credentials
        const applyParams = {
            SubAppId: appId ? parseInt(appId, 10) : 0,
            MediaType: "png",
            MediaName: `upload_${Date.now()}.png`,
            StorageRegion: "ap-guangzhou"
        };

        console.log(`[TencentUpload] Step 1: ApplyUpload`);
        const applyResp: ApplyUploadResponse = await client.ApplyUpload(applyParams);

        // Validate response and extract storage path
        const targetPath = validateApplyUploadResponse(applyResp);

        // Step 2: Upload file using appropriate method
        console.log(`[TencentUpload] Step 2: Upload file`);
        if (applyResp.UploadAddress && applyResp.StorageSignature) {
            // Method A: Direct VOD storage upload
            const uploadUrl = `https://${applyResp.UploadAddress}${targetPath}`;
            await uploadToVODStorage(buffer, uploadUrl, applyResp.StorageSignature);
        } else if (applyResp.TempCertificate && applyResp.StorageBucket && applyResp.StorageRegion) {
            // Method B: COS upload with temporary credentials
            await uploadToCOS(
                buffer,
                applyResp.TempCertificate,
                applyResp.StorageBucket,
                applyResp.StorageRegion,
                targetPath
            );
        }

        // Step 3: Commit upload to get FileId
        console.log(`[TencentUpload] Step 3: CommitUpload`);
        const commitParams = {
            SubAppId: applyParams.SubAppId,
            VodSessionKey: applyResp.VodSessionKey
        };
        const commitResp: CommitUploadResponse = await client.CommitUpload(commitParams);

        if (!commitResp.FileId) {
            throw new Error("CommitUpload did not return FileId");
        }

        console.log(`[TencentUpload] Successfully uploaded base64 image, FileId: ${commitResp.FileId}`);
        return commitResp.FileId;

    } catch (error: any) {
        console.error(`[TencentUpload] Failed to upload base64 image:`, error);
        throw new Error(`Failed to upload base64 image to Tencent VOD`);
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
