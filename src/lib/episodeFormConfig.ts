/**
 * Configuration constants for the new episode form
 */

export const DURATION_OPTIONS = [
    { value: "60", label: "短片", sublabel: "30-60秒", badge: "快速" },
    { value: "180", label: "标准", sublabel: "2-3分钟", badge: "推荐" },
    { value: "300", label: "长片", sublabel: "5分钟", badge: "" },
] as const;

export const TTS_OPTIONS = [
    { value: "volcengine", label: "火山引擎", badge: "推荐", description: "300+ 高品质音色" },
    { value: "gemini", label: "Gemini TTS", badge: "多语言", description: "Google 语音" },
] as const;

export const IMAGE_GEN_OPTIONS = [
    { value: "doubao", label: "豆包·即梦 4.5", badge: "默认", description: "风格化能力强" },
    { value: "seededit", label: "豆包·即梦 3.0 编辑", badge: "编辑", description: "支持 I2I 指令修图" },
    { value: "models/gemini-3-flash-preview", label: "Gemini 3 Flash", badge: "快速", description: "支持纵横比" },
] as const;

export type DurationOption = typeof DURATION_OPTIONS[number];
export type TtsOption = typeof TTS_OPTIONS[number];
export type ImageGenOption = typeof IMAGE_GEN_OPTIONS[number];
