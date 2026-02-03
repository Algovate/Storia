
// import * as tencentcloud from "tencentcloud-sdk-nodejs"; // Removed to prevent client-side bundling

import { AIProvider, GenerateContentParams, UnifiedResponse, ImageGenerationInput, ImageGenerationOutput, VideoGenerationInput, VideoGenerationOutput } from "../types";
import { TENCENT_CONSTANTS } from "./constants";
import { parseModelId } from "./utils";
import { CreateAigcImageTaskParams, CreateAigcVideoTaskParams, TaskDetailResponse } from "./types";
import { uploadBase64ImageToTencentVOD } from "./upload";


// const VodClient = tencentcloud.vod.v20180717.Client;

export class TencentProvider implements AIProvider {
    id = "tencent";
    private client: any;
    private appId: string;

    constructor() {
        const secretId = process.env.TENCENT_SECRET_ID;
        const secretKey = process.env.TENCENT_SECRET_KEY;
        this.appId = process.env.TENCENT_APP_ID || "";

        if (secretId && secretKey) {
            // Client initialization moved to async ensureClient() to allow dynamic import
            // and prevent client-side bundling of the SDK.
        }
    }

    async generateContent(params: GenerateContentParams): Promise<UnifiedResponse> {
        throw new Error("Text generation not supported by Tencent provider");
    }

    async generateImage(input: ImageGenerationInput): Promise<ImageGenerationOutput> {
        await this.ensureClient();

        const { modelName, modelVersion } = parseModelId(input.modelOverride || TENCENT_CONSTANTS.Defaults.IMAGE_MODEL);

        const params: CreateAigcImageTaskParams = {
            SubAppId: this.appId ? parseInt(this.appId, 10) : 0,
            ModelName: modelName,
            ModelVersion: modelVersion,
            Prompt: input.prompt,
            EnhancePrompt: TENCENT_CONSTANTS.Common.ENABLED,
            OutputConfig: {
                StorageMode: TENCENT_CONSTANTS.Common.STORAGE_MODE_TEMP,
                AspectRatio: input.aspectRatio || TENCENT_CONSTANTS.Defaults.ASPECT_RATIO,
            },
            TasksPriority: TENCENT_CONSTANTS.Defaults.PRIORITY,
        };

        try {
            const response = await this.client.CreateAigcImageTask(params);
            const taskId = response.TaskId;

            return await this.pollForTaskResult(taskId, "image");
        } catch (error: any) {
            console.error("[TencentProvider] generateImage Error:", error);
            throw error;
        }
    }

    async generateVideo(input: VideoGenerationInput): Promise<VideoGenerationOutput> {
        await this.ensureClient();

        const { modelName, modelVersion } = parseModelId(input.modelOverride || TENCENT_CONSTANTS.Defaults.VIDEO_MODEL);

        const params: CreateAigcVideoTaskParams = {
            SubAppId: this.appId ? parseInt(this.appId, 10) : 0,
            ModelName: modelName,
            ModelVersion: modelVersion,
            Prompt: input.prompt,
            EnhancePrompt: TENCENT_CONSTANTS.Common.ENABLED,
            OutputConfig: {
                StorageMode: TENCENT_CONSTANTS.Common.STORAGE_MODE_TEMP,
                AspectRatio: input.aspectRatio || TENCENT_CONSTANTS.Defaults.ASPECT_RATIO,
                AudioGeneration: input.withAudio ? TENCENT_CONSTANTS.Common.ENABLED : TENCENT_CONSTANTS.Common.DISABLED,
                PersonGeneration: TENCENT_CONSTANTS.Common.PERSON_GEN_ALLOW,
                Duration: input.duration ? Number(input.duration.toFixed(1)) : undefined, // Force float with decimal
            },
            TasksPriority: TENCENT_CONSTANTS.Defaults.PRIORITY,
        };

        // DEBUG: Log input sizes
        console.log(`[TencentProvider] Input stats: prompt=${input.prompt?.length}, startFrame=${input.startFrame?.length}, charRef=${input.characterReference?.length}`);

        // Add reference image if provided (for image-to-video)
        // Check for startFrame OR characterReference (as the UI might send it as characterReference for some models)
        // Check for startFrame OR characterReference (as the UI might send it as characterReference for some models)
        const referenceImage = input.startFrame || input.characterReference;
        if (referenceImage) {
            console.log(`[TencentProvider] Reference image provided, length: ${referenceImage.length}`);
            console.log(`[TencentProvider] Reference image prefix (first 100): ${referenceImage.substring(0, 100)}`);

            let fileId: string | undefined;
            let imageUrl: string | undefined;

            // Robust Base64 Detection
            // 1. Starts with data scheme
            // 2. Or is very long and doesn't look like a URL (fuzzy check)
            const isDataScheme = referenceImage.startsWith("data:image");
            const isLongString = referenceImage.length > 512; // URLs typically aren't this long, base64 images usually are
            const isNotUrl = !referenceImage.startsWith("http") && !referenceImage.startsWith("/");

            if (isDataScheme || (isLongString && isNotUrl)) {
                console.log(`[TencentProvider] Detected base64 image (scheme=${isDataScheme}, fuzzy=${isLongString && isNotUrl}), uploading to Tencent VOD...`);

                // Extract base64 data
                let base64Data = referenceImage;
                if (isDataScheme) {
                    base64Data = referenceImage.split(",")[1];
                }

                try {
                    fileId = await uploadBase64ImageToTencentVOD(base64Data, this.client, this.appId);
                    console.log(`[TencentProvider] Upload successful, FileId: ${fileId}`);
                } catch (error) {
                    console.error("[TencentProvider] Failed to upload base64 image:", error);
                    throw error;
                }
            } else {
                // It's a URL
                imageUrl = referenceImage;
                if (imageUrl.startsWith('/')) {
                    // Relative path - convert to absolute URL
                    const baseUrl = process.env.PUBLIC_BASE_URL || 'http://localhost:3000';
                    imageUrl = `${baseUrl}${imageUrl}`;
                    console.log(`[TencentProvider] Converted relative path to absolute URL: ${imageUrl}`);
                }
            }

            if (fileId) {
                params.FileInfos = [{
                    Type: "File",
                    Category: "Image",
                    FileId: fileId,
                }];
                console.log(`[TencentProvider] Added reference image via FileInfos with FileId: ${fileId}`);
            } else if (imageUrl) {
                params.FileInfos = [{
                    Type: "Url",
                    Category: "Image",
                    Url: imageUrl
                }];
                console.log(`[TencentProvider] Added reference image via FileInfos with Url: ${imageUrl}`);
            }

        } else {
            console.log(`[TencentProvider] No startFrame provided, proceeding with text-to-video`);
        }

        try {
            // Log curl command to temp file for debugging
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const debugFilePath = '/tmp/tencent_video_request.curl';

            // Construct curl command
            const endpoint = "https://vod.ap-guangzhou.tencentcloudapi.com";
            // Note: This is an approximation of the curl command since the SDK handles the actual signing.
            // We'll log the payload and relevant headers we know about.
            const curlCommand = `curl -X POST ${endpoint} \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(params, null, 2)}'`;



            // Dynamic import to avoid client-side bundling issues
            const fs = await import("fs");
            fs.writeFileSync(debugFilePath, curlCommand);
            console.log(`[TencentProvider] Wrote debug curl command to ${debugFilePath}`);
        } catch (err) {
            console.error("[TencentProvider] Failed to write debug curl command:", err);
        }

        try {
            const response = await this.client.CreateAigcVideoTask(params);
            const taskId = response.TaskId;

            // Return task ID for async polling
            return {
                taskId: taskId,
                mimeType: "video/mp4",
                debug: {
                    provider: "tencent",
                    request: params as unknown as Record<string, unknown>,
                    response: response
                }
            };
        } catch (error: any) {
            console.error("[TencentProvider] generateVideo Error:", error);
            throw error;
        }
    }

    private async ensureClient() {
        if (this.client) return;

        const secretId = process.env.TENCENT_SECRET_ID;
        const secretKey = process.env.TENCENT_SECRET_KEY;

        if (!secretId || !secretKey) {
            throw new Error("Tencent credentials not configured");
        }

        // Dynamic import to isolate Node.js SDK from client bundle
        const tencentcloud = await import("tencentcloud-sdk-nodejs");
        const VodClient = tencentcloud.vod.v20180717.Client;

        const clientConfig = {
            credential: {
                secretId: secretId,
                secretKey: secretKey,
            },
            region: "ap-guangzhou",
            profile: {
                httpProfile: {
                    endpoint: "vod.ap-guangzhou.tencentcloudapi.com",
                },
            },
        };
        this.client = new VodClient(clientConfig);
    }

    public async getTaskStatus(taskId: string): Promise<{ status: 'pending' | 'processing' | 'completed' | 'failed'; assetUrl?: string; progress?: number; error?: string; }> {
        await this.ensureClient();

        try {
            const response = await this.client.DescribeTaskDetail({ TaskId: taskId });
            const taskDetail = response as TaskDetailResponse;
            const status = taskDetail.TaskStatus || taskDetail.Status;

            // Debug logging to understand stuck tasks
            console.log(`[TencentProvider] Task ${taskId} status: ${status}`, {
                taskStatus: taskDetail.TaskStatus,
                status: taskDetail.Status,
                hasVideoTask: !!taskDetail.AigcVideoTask,
                videoTaskStatus: taskDetail.AigcVideoTask?.Status,
                videoTaskErrCode: taskDetail.AigcVideoTask?.ErrCode,
            });

            if (status === TENCENT_CONSTANTS.TaskStatus.FINISH) {
                // Video check
                let videoUrl: string | undefined;
                if (taskDetail.AigcVideoTask && taskDetail.AigcVideoTask.Output?.FileInfos?.[0]?.FileUrl) {
                    videoUrl = taskDetail.AigcVideoTask.Output.FileInfos[0].FileUrl;
                } else if (taskDetail.AigcVideoResult && taskDetail.AigcVideoResult.ResultUrl) {
                    videoUrl = taskDetail.AigcVideoResult.ResultUrl;
                }

                // Check for inner task failure
                if (!videoUrl && taskDetail.AigcVideoTask && taskDetail.AigcVideoTask.Status === 'FAIL') {
                    console.error("[TencentProvider] Inner AigcVideoTask failed:", taskDetail.AigcVideoTask);
                    return { status: 'failed', error: taskDetail.AigcVideoTask.Message || `Inner task failed with code ${taskDetail.AigcVideoTask.ErrCode}` };
                }

                if (videoUrl) {
                    return { status: 'completed', assetUrl: videoUrl, progress: 100 };
                }

                // Check for Image Result
                let imageUrl: string | undefined;
                if (taskDetail.AigcImageTask && taskDetail.AigcImageTask.Output?.FileInfos?.[0]?.FileUrl) {
                    imageUrl = taskDetail.AigcImageTask.Output.FileInfos[0].FileUrl;
                } else if (taskDetail.AigcImageResult && taskDetail.AigcImageResult.ResultUrl) {
                    imageUrl = taskDetail.AigcImageResult.ResultUrl;
                }

                if (imageUrl) {
                    return { status: 'completed', assetUrl: imageUrl, progress: 100 };
                }

                console.error("[TencentProvider] Task finished but no result URL found. Full TaskDetail:", JSON.stringify(taskDetail, null, 2));
                return { status: 'failed', error: 'Result URL not found in completed task' };
            } else if (status === TENCENT_CONSTANTS.TaskStatus.FAIL || status === TENCENT_CONSTANTS.TaskStatus.ABORTED) {
                const errorMsg = taskDetail?.AigcVideoTask?.Message || taskDetail.Message || `Task ${status}`;
                const errorCode = taskDetail?.AigcVideoTask?.ErrCode || taskDetail.ErrCode;
                console.error(`[TencentProvider] Task ${taskId} failed:`, { status, errorMsg, errorCode });
                return { status: 'failed', error: errorMsg };
            } else if (status === TENCENT_CONSTANTS.TaskStatus.PROCESSING) {
                // Estimate progress based on task age (optional)
                // For now, just return processing with no specific progress
                console.log(`[TencentProvider] Task ${taskId} still processing`);
                return { status: 'processing', progress: undefined };
            }

            // PENDING or unknown status
            console.log(`[TencentProvider] Task ${taskId} in pending/unknown state:`, status);
            return { status: status === TENCENT_CONSTANTS.TaskStatus.PROCESSING ? 'processing' : 'pending' };
        } catch (error: any) {
            console.error(`[TencentProvider] Failed to check status for task ${taskId}:`, error);
            return { status: 'failed', error: error.message || 'Status check failed' };
        }
    }

    private async pollForTaskResult(taskId: string, type: "image" | "video"): Promise<ImageGenerationOutput | VideoGenerationOutput> {
        const maxRetries = 180; // ~30 minutes total (30s + 179 * 10s)

        for (let i = 0; i < maxRetries; i++) {
            const delayMs = i === 0 ? 30000 : 10000;
            await new Promise(resolve => setTimeout(resolve, delayMs));

            const status = await this.getTaskStatus(taskId);

            if (status.status === 'completed' && status.assetUrl) {
                if (type === 'image') {
                    // Fetch image and convert to base64 for legacy compatibility if needed
                    // But for now defaulting to just returning what we have if the callee expects it
                    // NOTE: generateImage is still using this, so we need to support image return type
                    const imgResponse = await fetch(status.assetUrl);
                    const arrayBuffer = await imgResponse.arrayBuffer();
                    const base64 = Buffer.from(arrayBuffer).toString("base64");
                    return { imageData: base64, mimeType: "image/png" };
                } else {
                    return { videoData: status.assetUrl, mimeType: "video/mp4" };
                }
            } else if (status.status === 'failed') {
                throw new Error(status.error || `${type} generation failed`);
            }
            // Continue polling
        }
        throw new Error(`${type} generation timed out`);
    }
}
