// tencentcloud-sdk-nodejs import removed to prevent client-side bundling
// COS SDK is imported dynamically to prevent client-side bundling issues

import type {
    TempCertificate,
    ApplyUploadResponse,
    TencentVODClient,
} from "./types";
import { UPLOAD_CONSTANTS } from "./constants";
import { inferMediaType, validateApplyUploadResponse, parseSubAppId } from "./utils";
import { imageUploadCache } from "./cache";
import { logger } from "@/lib/infra/logger";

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
                logger.error("[TencentUpload] COS putObject failed", { error: err });
                reject(new Error(`COS upload failed: ${err.message}`));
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
    signature: string
): Promise<void> {
    logger.info(`[TencentUpload] Uploading to VOD storage`, { uploadUrl });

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
            throw new Error("PullUpload did not return a FileId");
        }

        logger.info(`[TencentUpload] Image upload succeeded`, { fileId: response.FileId });
        return response.FileId;
    } catch (error: any) {
        logger.error(`[TencentUpload] Image upload failed`, { error, imageUrl });
        throw error;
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
        logger.info(`[TencentUpload] Step 3: CommitUpload`);
        const commitParams = {
            SubAppId: applyParams.SubAppId,
            VodSessionKey: applyResp.VodSessionKey
        };
        const commitResp = await client.CommitUpload(commitParams);

        if (!commitResp.FileId) {
            throw new Error("CommitUpload did not return FileId");
        }

        logger.info(`[TencentUpload] Base64 upload succeeded`, { fileId: commitResp.FileId });
        return commitResp.FileId;

    } catch (error: any) {
        logger.error(`[TencentUpload] Base64 upload failed`, { error });
        throw error;
    }
}

export { imageUploadCache };
