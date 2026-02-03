
export const TENCENT_CONSTANTS = {
    Common: {
        ENABLED: "Enabled" as const,
        DISABLED: "Disabled" as const,
        STORAGE_MODE_TEMP: "Temporary" as const,
        PERSON_GEN_ALLOW: "AllowAdult" as const,
    },
    TaskStatus: {
        PROCESSING: "PROCESSING",
        FINISH: "FINISH",
        FAIL: "FAIL",
        ABORTED: "ABORTED",
    },
    Defaults: {
        IMAGE_MODEL: "GEM-2.5",
        VIDEO_MODEL: "GV-3.1-fast",
        ASPECT_RATIO: "16:9",
        PRIORITY: 0,
    }
};

export const MODEL_PREFIXES: Record<string, string> = {
    "GV-": "GV",
    "Hailuo-": "Hailuo",
    "Kling-": "Kling",
    "Jimeng-": "Jimeng",
    "Vidu-": "Vidu",
    "Hunyuan-": "Hunyuan",
    "Mingmou-": "Mingmou",
    "GEM-": "GEM",
    "Qwen-": "Qwen",
    "Sora-": "OS",
    "OS-": "OS"
};

/**
 * Upload-related constants
 */
export const UPLOAD_CONSTANTS = {
    DEFAULT_STORAGE_REGION: "ap-guangzhou",
    DEFAULT_MEDIA_TYPE: "jpg",
    CACHE_TTL_MS: 24 * 60 * 60 * 1000, // 24 hours
    MEDIA_TYPE_MAP: {
        jpg: "jpg",
        jpeg: "jpg",
        png: "png",
        gif: "gif",
        webp: "webp",
    } as Record<string, string>,
};

