export const MODEL_TYPES = {
    IMAGE: "image",
    VIDEO: "video",
    TTS: "tts",
    TEXT: "text",
    IMAGE_EDIT: "image_edit",
} as const;

export type ModelType = typeof MODEL_TYPES[keyof typeof MODEL_TYPES];

export const MODEL_TYPE_LABELS: Record<ModelType, string> = {
    [MODEL_TYPES.IMAGE]: "图像",
    [MODEL_TYPES.VIDEO]: "视频",
    [MODEL_TYPES.TTS]: "语音",
    [MODEL_TYPES.TEXT]: "文本", // Updated from "大模型"
    [MODEL_TYPES.IMAGE_EDIT]: "图像编辑",
};
