import FormData from 'form-data';
import fs from 'fs';
import path from 'path';

/**
 * Upload policy data returned from Aliyun DashScope API
 */
interface UploadPolicyData {
    upload_dir: string;
    upload_host: string;
    oss_access_key_id: string;
    signature: string;
    policy: string;
    x_oss_object_acl: string;
    x_oss_forbid_overwrite: string;
}

/**
 * Get file upload policy from Aliyun DashScope API
 * Note: This API has rate limiting, exceeding the limit will cause request failures
 */
async function getUploadPolicy(
    apiKey: string,
    modelName: string
): Promise<UploadPolicyData> {
    const url = new URL('https://dashscope.aliyuncs.com/api/v1/uploads');
    url.searchParams.append('action', 'getPolicy');
    url.searchParams.append('model', modelName);

    const response = await fetch(url.toString(), {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
        },
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to get upload policy: ${errorText}`);
    }

    const result = await response.json();
    return result.data;
}

/**
 * Upload file to Aliyun OSS temporary storage
 */
async function uploadFileToOss(
    policyData: UploadPolicyData,
    filePath: string
): Promise<string> {
    const fileName = path.basename(filePath);
    const key = `${policyData.upload_dir}/${fileName}`;

    const formData = new FormData();
    formData.append('OSSAccessKeyId', policyData.oss_access_key_id);
    formData.append('Signature', policyData.signature);
    formData.append('policy', policyData.policy);
    formData.append('x-oss-object-acl', policyData.x_oss_object_acl);
    formData.append('x-oss-forbid-overwrite', policyData.x_oss_forbid_overwrite);
    formData.append('key', key);
    formData.append('success_action_status', '200');
    formData.append('file', fs.createReadStream(filePath), fileName);

    const response = await fetch(policyData.upload_host, {
        method: 'POST',
        body: formData as any,
        headers: formData.getHeaders(),
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to upload file: ${errorText}`);
    }

    return `oss://${key}`;
}

/**
 * Upload file to Aliyun OSS and get temporary URL
 * 
 * @param apiKey - Aliyun DashScope API key
 * @param modelName - Model name (e.g., "qwen-vl-plus")
 * @param filePath - Local file path to upload
 * @returns OSS URL (valid for 48 hours)
 * 
 * @example
 * ```typescript
 * const ossUrl = await uploadFileAndGetUrl(
 *   process.env.DASHSCOPE_API_KEY!,
 *   'qwen-vl-plus',
 *   '/tmp/image.png'
 * );
 * console.log('Temporary URL (valid for 48 hours):', ossUrl);
 * ```
 */
export async function uploadFileAndGetUrl(
    apiKey: string,
    modelName: string,
    filePath: string
): Promise<string> {
    // 1. Get upload policy (note: this API has rate limiting)
    const policyData = await getUploadPolicy(apiKey, modelName);

    // 2. Upload file to OSS
    const ossUrl = await uploadFileToOss(policyData, filePath);

    return ossUrl;
}

/**
 * Upload buffer to Aliyun OSS and get temporary URL
 * Useful when you have file data in memory instead of on disk
 * 
 * @param apiKey - Aliyun DashScope API key
 * @param modelName - Model name (e.g., "qwen-vl-plus")
 * @param buffer - File buffer to upload
 * @param filename - Filename to use for the upload
 * @returns OSS URL (valid for 48 hours)
 */
export async function uploadBufferAndGetUrl(
    apiKey: string,
    modelName: string,
    buffer: Buffer,
    filename: string
): Promise<string> {
    // 1. Get upload policy
    const policyData = await getUploadPolicy(apiKey, modelName);

    // 2. Upload buffer to OSS
    const key = `${policyData.upload_dir}/${filename}`;

    const formData = new FormData();
    formData.append('OSSAccessKeyId', policyData.oss_access_key_id);
    formData.append('Signature', policyData.signature);
    formData.append('policy', policyData.policy);
    formData.append('x-oss-object-acl', policyData.x_oss_object_acl);
    formData.append('x-oss-forbid-overwrite', policyData.x_oss_forbid_overwrite);
    formData.append('key', key);
    formData.append('success_action_status', '200');
    formData.append('file', buffer, filename);

    const response = await fetch(policyData.upload_host, {
        method: 'POST',
        body: formData as any,
        headers: formData.getHeaders(),
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to upload buffer: ${errorText}`);
    }

    return `oss://${key}`;
}
