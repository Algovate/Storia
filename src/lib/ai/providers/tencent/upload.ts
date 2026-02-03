// tencentcloud-sdk-nodejs import removed to prevent client-side bundling
// COS SDK is imported dynamically to prevent client-side bundling issues

import type {
    TempCertificate,
    ApplyUploadResponse,
    TencentVODClient,
    CosAuthorizationOptions,
    CosAuthorizationCallback
} from "./types";
import { UPLOAD_CONSTANTS } from "./constants";
import { inferMediaType, validateApplyUploadResponse, parseSubAppId } from "./utils";
import { imageUploadCache } from "./cache";
import { logger } from "@/lib/infra/logger";

/**
 * Custom error class for Tencent upload failures
 */
export class TencentUploadError extends Error {
    constructor(message: string, public context?: Record<string, any>) {
        super(message);
        this.name = "TencentUploadError";
    }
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
    client: TencentVODClient,
    appId: string
): Promise<string> {
    logger.info(`[TencentUpload] Starting image upload`, { imageUrl: imageUrl.substring(0, 100) });

    try {
        // Use PullUpload API to pull image from URL
        const params = {
            SubAppId: parseSubAppId(appId),
            MediaUrl: imageUrl,
            MediaType: inferMediaType(imageUrl),
        };

        const response = await client.PullUpload(params);

        if (!response.FileId) {
            throw new TencentUploadError("PullUpload did not return a FileId", { imageUrl });
        }

        logger.info(`[TencentUpload] Image upload succeeded`, { fileId: response.FileId });
        return response.FileId;
    } catch (error: any) {
        logger.error(`[TencentUpload] Image upload failed`, { error, imageUrl });
        if (error instanceof TencentUploadError) throw error;
        throw new TencentUploadError(`Upload failed: ${error.message}`, { cause: error });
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
    client: TencentVODClient,
    appId: string
): Promise<string> {
    logger.info(`[TencentUpload] Starting base64 upload`, { size: base64Data.length });

    try {
        const buffer = Buffer.from(base64Data, "base64");

        // Step 1: Apply for upload credentials
        const applyParams = {
            SubAppId: parseSubAppId(appId),
            MediaType: "png",
            MediaName: `upload_${Date.now()}.png`,
            StorageRegion: UPLOAD_CONSTANTS.DEFAULT_STORAGE_REGION
        };

        logger.info(`[TencentUpload] Step 1: ApplyUpload`);
        const applyResp: ApplyUploadResponse = await client.ApplyUpload(applyParams);

        // Validate response and extract storage path
        const targetPath = validateApplyUploadResponse(applyResp);

        // Step 2: Upload file using appropriate method
        logger.info(`[TencentUpload] Step 2: Upload file`);
        await handleStorageUpload(buffer, applyResp, targetPath);

        // Step 3: Commit upload to get FileId
        logger.info(`[TencentUpload] Step 3: CommitUpload`);
        const commitParams = {
            SubAppId: applyParams.SubAppId,
            VodSessionKey: applyResp.VodSessionKey
        };
        const commitResp = await client.CommitUpload(commitParams);

        if (!commitResp.FileId) {
            throw new TencentUploadError("CommitUpload did not return FileId");
        }

        logger.info(`[TencentUpload] Base64 upload succeeded`, { fileId: commitResp.FileId });
        return commitResp.FileId;

    } catch (error: any) {
        logger.error(`[TencentUpload] Base64 upload failed`, { error });
        if (error instanceof TencentUploadError) throw error;
        throw new TencentUploadError(`Base64 upload failed: ${error.message}`, { cause: error });
    }
}

// ============================================================================
// Internal Helper Functions
// ============================================================================

/**
 * Handle the actual file upload step based on the ApplyUpload response
 */
async function handleStorageUpload(
    buffer: Buffer,
    applyResp: ApplyUploadResponse,
    targetPath: string
): Promise<void> {
    // Method A: Direct VOD storage upload (preferred if available)
    if (applyResp.UploadAddress && applyResp.StorageSignature) {
        const uploadUrl = `https://${applyResp.UploadAddress}${targetPath}`;
        await uploadToVODStorage(buffer, uploadUrl, applyResp.StorageSignature);
        return;
    }

    // Method B: COS upload with temporary credentials
    if (applyResp.TempCertificate && applyResp.StorageBucket && applyResp.StorageRegion) {
        await uploadToCOS(
            buffer,
            applyResp.TempCertificate,
            applyResp.StorageBucket,
            applyResp.StorageRegion,
            targetPath
        );
        return;
    }

    throw new TencentUploadError("No valid upload method found in ApplyUpload response");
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
    logger.info('[TencentUpload] Uploading to COS', { bucket, region, path });

    const COSModule = await import("cos-nodejs-sdk-v5");
    const COS = COSModule.default || COSModule;

    const cos = new COS({
        getAuthorization: function (options: CosAuthorizationOptions, callback: CosAuthorizationCallback) {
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
        }, function (err: unknown, data: unknown) {
            if (err) {
                const errorObj = err as Error;
                logger.error("[TencentUpload] COS putObject failed", { error: err });
                reject(new TencentUploadError(`COS upload failed: ${errorObj.message || String(err)}`));
            } else {
                logger.info("[TencentUpload] COS putObject succeeded", { data });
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
    signature: string,
    contentType: string = "image/png"
): Promise<void> {
    logger.info(`[TencentUpload] Uploading to VOD storage`, { uploadUrl });

    const response = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
            "Authorization": signature,
            "Content-Type": contentType
        },
        body: new Uint8Array(buffer) // Convert Buffer to Uint8Array for fetch compatibility
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new TencentUploadError(`VOD storage upload failed: ${response.status} ${errText}`, {
            status: response.status,
            uploadUrl
        });
    }
}


export { imageUploadCache };
