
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

/**
 * Upload-related types
 */

/**
 * Temporary credentials for COS upload
 */
export interface TempCertificate {
    SecretId: string;
    SecretKey: string;
    Token: string;
    StartTime?: number;
    ExpiredTime: number;
}

/**
 * Response from ApplyUpload API
 */
export interface ApplyUploadResponse {
    StorageSignature?: string;
    StoragePath?: string;
    UploadAddress?: string;
    VodSessionKey: string;
    TempCertificate?: TempCertificate;
    MediaStoragePath?: string;
    StorageBucket?: string;
    StorageRegion?: string;
}

/**
 * Response from PullUpload API
 */
export interface PullUploadResponse {
    FileId: string;
}

/**
 * Response from CommitUpload API
 */
export interface CommitUploadResponse {
    FileId: string;
}

/**
 * Tencent VOD Client Interface
 */
export interface TencentVODClient {
    PullUpload(params: {
        SubAppId: number;
        MediaUrl: string;
        MediaType: string;
    }): Promise<PullUploadResponse>;

    ApplyUpload(params: {
        SubAppId: number;
        MediaType: string;
        MediaName: string;
        StorageRegion: string;
    }): Promise<ApplyUploadResponse>;

    CommitUpload(params: {
        SubAppId: number;
        VodSessionKey: string;
    }): Promise<CommitUploadResponse>;
}

/**
 * COS SDK Authorization Options
 */
export interface CosAuthorizationOptions {
    Method: string;
    Key: string;
    Query?: Record<string, string>;
    Headers?: Record<string, string>;
}

/**
 * COS SDK Authorization Callback
 */
export interface CosAuthorizationCallback {
    (data: {
        TmpSecretId: string;
        TmpSecretKey: string;
        SecurityToken: string;
        StartTime: number;
        ExpiredTime: number;
    }): void;
}

