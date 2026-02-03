
import * as tencentcloud from "tencentcloud-sdk-nodejs";
import { AIProvider, GenerateContentParams, UnifiedResponse, ImageGenerationInput, ImageGenerationOutput, VideoGenerationInput, VideoGenerationOutput } from "../types";
import { TENCENT_CONSTANTS } from "./constants";
import { parseModelId } from "./utils";
import { CreateAigcImageTaskParams, CreateAigcVideoTaskParams, TaskDetailResponse } from "./types";
import { uploadImageToTencentVOD, imageUploadCache } from "./upload";

const VodClient = tencentcloud.vod.v20180717.Client;

export class TencentProvider implements AIProvider {
    id = "tencent";
    private client: any;
    private appId: string;

    constructor() {
        const secretId = process.env.TENCENT_SECRET_ID;
        const secretKey = process.env.TENCENT_SECRET_KEY;
        this.appId = process.env.TENCENT_APP_ID || "";

        if (secretId && secretKey) {
            const clientConfig = {
                credential: {
                    secretId: secretId,
                    secretKey: secretKey,
                },
                region: "",
                profile: {
                    httpProfile: {
                        endpoint: "vod.ap-guangzhou.tencentcloudapi.com",
                    },
                },
            };
            this.client = new VodClient(clientConfig);
        }
    }

    async generateContent(params: GenerateContentParams): Promise<UnifiedResponse> {
        throw new Error("Text generation not supported by Tencent provider");
    }

    async generateImage(input: ImageGenerationInput): Promise<ImageGenerationOutput> {
        this.ensureClient();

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
        this.ensureClient();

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
            },
            TasksPriority: TENCENT_CONSTANTS.Defaults.PRIORITY,
        };

        // Add reference image if provided (for image-to-video)
        if (input.startFrame) {
            console.log(`[TencentProvider] Reference image provided: ${input.startFrame.substring(0, 100)}`);

            // Convert relative path to absolute URL if needed
            let imageUrl = input.startFrame;
            if (imageUrl.startsWith('/')) {
                // Relative path - convert to absolute URL
                const baseUrl = process.env.PUBLIC_BASE_URL || 'http://localhost:3000';
                imageUrl = `${baseUrl}${imageUrl}`;
                console.log(`[TencentProvider] Converted relative path to absolute URL: ${imageUrl.substring(0, 100)}`);
            }

            // Check cache first
            let fileId = imageUploadCache.get(imageUrl);

            if (fileId) {
                console.log(`[TencentProvider] Using cached FileId: ${fileId}`);
            } else {
                // Upload image to Tencent VOD
                console.log(`[TencentProvider] Uploading image to Tencent VOD...`);
                fileId = await uploadImageToTencentVOD(imageUrl, this.client, this.appId);
                imageUploadCache.set(imageUrl, fileId);
            }

            params.FileInfos = [{ FileId: fileId }];
            console.log(`[TencentProvider] Added reference image via FileInfos with FileId: ${fileId}`);
        } else {
            console.log(`[TencentProvider] No startFrame provided, proceeding with text-to-video`);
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

    private ensureClient() {
        if (!this.client) throw new Error("Tencent credentials not configured");
    }

    public async getTaskStatus(taskId: string): Promise<{ status: 'pending' | 'processing' | 'completed' | 'failed'; assetUrl?: string; progress?: number; error?: string; }> {
        this.ensureClient();

        try {
            const response = await this.client.DescribeTaskDetail({ TaskId: taskId });
            const taskDetail = response as TaskDetailResponse;
            const status = taskDetail.TaskStatus || taskDetail.Status;

            if (status === TENCENT_CONSTANTS.TaskStatus.FINISH) {
                // Video check
                let videoUrl: string | undefined;
                if (taskDetail.AigcVideoTask && taskDetail.AigcVideoTask.Output?.FileInfos?.[0]?.FileUrl) {
                    videoUrl = taskDetail.AigcVideoTask.Output.FileInfos[0].FileUrl;
                } else if (taskDetail.AigcVideoResult && taskDetail.AigcVideoResult.ResultUrl) {
                    videoUrl = taskDetail.AigcVideoResult.ResultUrl;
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

                return { status: 'failed', error: 'Result URL not found in completed task' };
            } else if (status === TENCENT_CONSTANTS.TaskStatus.FAIL || status === TENCENT_CONSTANTS.TaskStatus.ABORTED) {
                return { status: 'failed', error: `Task failed with status: ${status}` };
            }

            return { status: 'processing' };
        } catch (error: any) {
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
