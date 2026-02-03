
// src/lib/ai/providers/tencent/types.ts
export interface TencentModelInfo {
    modelName: string;
    modelVersion: string;
}

export interface CreateAigcImageTaskParams {
    SubAppId: number;
    ModelName: string;
    ModelVersion: string;
    Prompt?: string;
    EnhancePrompt?: "Enabled" | "Disabled";
    OutputConfig?: {
        StorageMode?: "Temporary" | "Cos";
        AspectRatio?: string;
    };
    TasksPriority?: number;
}

export interface CreateAigcVideoTaskParams {
    SubAppId: number;
    ModelName: string;
    ModelVersion: string;
    Prompt?: string;
    EnhancePrompt?: "Enabled" | "Disabled";
    FileInfos?: Array<{
        Type?: "File" | "Url";
        Category?: "Image" | "Video";
        FileId?: string;
        Url?: string;
    }>;
    OutputConfig?: {
        StorageMode?: "Temporary" | "Cos";
        AspectRatio?: string;
        AudioGeneration?: "Enabled" | "Disabled";
        PersonGeneration?: "AllowAdult" | "Strict";
        Duration?: number; // Time in seconds (4, 8, or 12)
    };
    TasksPriority?: number;
}

export interface AigcImageResult {
    ResultUrl: string;
}

export interface AigcVideoResult {
    ResultUrl: string;
}

export interface AigcTaskOutput {
    FileInfos: Array<{
        FileUrl: string;
        FileId?: string;
        StorageMode?: string;
    }>;
}

export interface TaskDetailResponse {
    TaskType: string;
    Status: "PROCESSING" | "FINISH" | "FAIL" | "ABORTED"; // API returns "Status" at top level sometimes, or use TaskStatus if available
    TaskStatus?: "PROCESSING" | "FINISH" | "FAIL" | "ABORTED"; // Keep both for safety based on observation
    ErrCode?: number;
    Message?: string;

    // New structure based on "AigcImageTask"
    AigcImageTask?: {
        TaskId: string;
        Status: string;
        ErrCode: number;
        Message: string;
        Output: AigcTaskOutput;
    };

    // Assuming similar structure for video, but keeping old one as fallback until verified
    AigcVideoTask?: {
        TaskId: string;
        Status: string;
        ErrCode: number;
        Message: string;
        Output: AigcTaskOutput;
    };

    // Keep old ones just in case different API versions behave differently, but mark as optional
    AigcImageResult?: AigcImageResult; // Deprecated/Incorrect based on test
    AigcVideoResult?: AigcVideoResult; // Deprecated/Incorrect based on test
}
