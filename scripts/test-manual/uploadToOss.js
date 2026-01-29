/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Aliyun OSS Upload Utility for Node.js
 * 阿里云 OSS 上传工具
 */

const https = require('https');
const fs = require('fs');
const path = require('path');
const FormData = require('form-data');

/**
 * Get file upload policy from Aliyun DashScope API
 * Note: This API has rate limiting, exceeding the limit will cause request failures
 * 
 * @param {string} apiKey - DASHSCOPE_API_KEY
 * @param {string} modelName - Model name (e.g., "qwen-vl-plus")
 * @returns {Promise<Object>} Upload policy data
 */
async function getUploadPolicy(apiKey, modelName) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'dashscope.aliyuncs.com',
            port: 443,
            path: `/api/v1/uploads?action=getPolicy&model=${encodeURIComponent(modelName)}`,
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
            },
            timeout: 30000,
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => {
                data += chunk;
            });

            res.on('end', () => {
                if (res.statusCode !== 200) {
                    reject(new Error(`Failed to get upload policy: ${data}`));
                    return;
                }

                try {
                    const response = JSON.parse(data);
                    resolve(response.data);
                } catch (error) {
                    reject(new Error(`Failed to parse upload policy response: ${error.message}`));
                }
            });
        });

        req.on('error', reject);
        req.on('timeout', () => {
            req.destroy();
            reject(new Error('Get upload policy timeout'));
        });

        req.end();
    });
}

/**
 * Upload file to Aliyun OSS temporary storage
 * 
 * @param {Object} policyData - Upload policy data from getUploadPolicy
 * @param {string} filePath - Local file path to upload
 * @returns {Promise<string>} OSS URL (oss://...)
 */
async function uploadFileToOss(policyData, filePath) {
    return new Promise((resolve, reject) => {
        const fileName = path.basename(filePath);
        const key = `${policyData.upload_dir}/${fileName}`;

        const form = new FormData();
        form.append('OSSAccessKeyId', policyData.oss_access_key_id);
        form.append('Signature', policyData.signature);
        form.append('policy', policyData.policy);
        form.append('x-oss-object-acl', policyData.x_oss_object_acl);
        form.append('x-oss-forbid-overwrite', policyData.x_oss_forbid_overwrite);
        form.append('key', key);
        form.append('success_action_status', '200');
        form.append('file', fs.createReadStream(filePath));

        // Parse upload_host to get hostname and path
        const uploadUrl = new URL(policyData.upload_host);

        const options = {
            hostname: uploadUrl.hostname,
            port: uploadUrl.port || 443,
            path: uploadUrl.pathname,
            method: 'POST',
            headers: form.getHeaders(),
            timeout: 60000,
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => {
                data += chunk;
            });

            res.on('end', () => {
                if (res.statusCode !== 200) {
                    reject(new Error(`Failed to upload file: ${data}`));
                    return;
                }

                // Extract bucket name from hostname (key does not include bucket)
                // upload_host format: https://<bucket>.<region>.aliyuncs.com
                const bucketName = uploadUrl.hostname.split('.')[0];
                resolve(`oss://${bucketName}/${key}`);
            });
        });

        req.on('error', reject);
        req.on('timeout', () => {
            req.destroy();
            reject(new Error('Upload timeout'));
        });

        form.pipe(req);
    });
}

/**
 * Upload file to Aliyun OSS and get temporary URL
 * 
 * @param {string} apiKey - DASHSCOPE_API_KEY
 * @param {string} modelName - Model name (e.g., "qwen-vl-plus")
 * @param {string} filePath - Local file path to upload
 * @returns {Promise<string>} OSS URL (valid for 48 hours)
 * 
 * @example
 * const ossUrl = await uploadFileAndGetUrl(
 *   process.env.DASHSCOPE_API_KEY,
 *   'qwen-vl-plus',
 *   '/tmp/image.png'
 * );
 * console.log('Temporary URL (valid for 48 hours):', ossUrl);
 */
async function uploadFileAndGetUrl(apiKey, modelName, filePath) {
    // 1. Get upload policy (note: this API has rate limiting)
    const policyData = await getUploadPolicy(apiKey, modelName);

    console.log('DEBUG: Policy Data:', JSON.stringify(policyData, null, 2));

    // 2. Upload file to OSS
    const ossUrl = await uploadFileToOss(policyData, filePath);

    return ossUrl;
}

module.exports = {
    uploadFileAndGetUrl,
    getUploadPolicy,
    uploadFileToOss,
};
