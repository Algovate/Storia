import { EpisodeStatus, PanelStatus } from "@prisma/client";

// Episode status display configuration
export const EPISODE_STATUS_CONFIG: Record<
    EpisodeStatus,
    { label: string; color: string; description: string }
> = {
    INIT: {
        label: "新建",
        color: "bg-gray-500",
        description: "剧集已创建，等待输入故事",
    },
    STORY_READY: {
        label: "分镜完成",
        color: "bg-blue-500",
        description: "故事已解析为分镜",
    },
    REF_READY: {
        label: "角色就绪",
        color: "bg-purple-500",
        description: "角色母图已确认",
    },
    GENERATING: {
        label: "生成中",
        color: "bg-yellow-500",
        description: "正在生成漫画格",
    },
    VERIFYING: {
        label: "检测中",
        color: "bg-orange-500",
        description: "一致性检测进行中",
    },
    DONE: {
        label: "已完成",
        color: "bg-green-500",
        description: "剧集已完成",
    },
};

// Panel status display configuration
export const PANEL_STATUS_CONFIG: Record<
    PanelStatus,
    { label: string; color: string }
> = {
    PENDING: { label: "待生成", color: "bg-gray-400" },
    GENERATING: { label: "生成中", color: "bg-blue-400" },
    CHECKING: { label: "检测中", color: "bg-yellow-400" },
    APPROVED: { label: "已通过", color: "bg-green-400" },
    REJECTED: { label: "已拒绝", color: "bg-red-400" },
    FAILED: { label: "生成失败", color: "bg-red-600" },
};

// Camera types for panel composition
export const CAMERA_TYPES = [
    { value: "close-up", label: "特写", description: "面部或细节" },
    { value: "medium", label: "中景", description: "半身" },
    { value: "wide", label: "远景", description: "全身或场景" },
    { value: "over-shoulder", label: "过肩", description: "对话场景" },
    { value: "bird-eye", label: "俯视", description: "从上往下" },
    { value: "low-angle", label: "仰视", description: "从下往上" },
] as const;

// Emotion options for characters
export const EMOTIONS = [
    { value: "happy", label: "开心", emoji: "😊" },
    { value: "sad", label: "难过", emoji: "😢" },
    { value: "angry", label: "生气", emoji: "😠" },
    { value: "surprised", label: "惊讶", emoji: "😮" },
    { value: "scared", label: "害怕", emoji: "😨" },
    { value: "neutral", label: "平静", emoji: "😐" },
    { value: "determined", label: "坚定", emoji: "💪" },
    { value: "confused", label: "困惑", emoji: "🤔" },
] as const;

// Export format options
export type ExportFormat = "webtoon" | "png" | "audio-zip" | "video-zip" | "capcut" | "video-full";

export interface ExportFormatOption {
    value: ExportFormat;
    label: string;
    description: string;
    icon?: string;
    requiresAudio?: boolean;
    requiresVideo?: boolean;
    requiresImages?: boolean;
}

export const EXPORT_FORMATS: ExportFormatOption[] = [
    {
        value: "video-full",
        label: "合成视频 (MP4)",
        description: "将所有分镜视频合成为完整视频",
        requiresVideo: true,
    },
    {
        value: "capcut",
        label: "CapCut 草稿",
        description: "导出为 CapCut 可导入的草稿文件",
    },
    {
        value: "webtoon",
        label: "Webtoon 预览",
        description: "在线预览 HTML 格式",
        requiresImages: true,
    },
    {
        value: "png",
        label: "PNG 打包",
        description: "下载所有分镜图片 ZIP 文件",
        requiresImages: true,
    },
    {
        value: "audio-zip",
        label: "音频打包",
        description: "下载所有分镜音频 ZIP 文件",
        requiresAudio: true,
    },
    {
        value: "video-zip",
        label: "视频打包",
        description: "下载所有分镜视频 ZIP 文件",
        requiresVideo: true,
    },
] as const;

// Aspect ratios with resolutions for export and generation
export const ASPECT_RATIOS = [
    { label: "1:1 (正方形)", value: "1:1", width: 1024, height: 1024 },
    { label: "16:9 (横屏)", value: "16:9", width: 1280, height: 720 },
    { label: "9:16 (竖屏)", value: "9:16", width: 720, height: 1280 },
    { label: "4:3 (标准)", value: "4:3", width: 1024, height: 768 },
    { label: "3:4 (纵向)", value: "3:4", width: 768, height: 1024 },
] as const;

export type AspectRatioValue = typeof ASPECT_RATIOS[number]["value"];

export const STYLE_PRESETS = [
    { label: "日式黑白", value: "Japanese Manga, Clean Lines, Monochrome", color: "#1a1a1a" },
    { label: "电影质感", value: "Cinematic, Dramatic Lighting, Movie Still", color: "#4a3728" },
    { label: "水彩风格", value: "Watercolor, Soft Colors, Artistic", color: "#7eb8c9" },
    { label: "美漫风格", value: "American Comic, Bold Colors, Superhero Style", color: "#e63946" },
    { label: "赛博朋克", value: "Cyberpunk, Neon Glow, Futuristic", color: "#ff00ff" },
    { label: "复古动画", value: "80s Anime, Cel Shaded, Retro", color: "#f4a261" },
] as const;


export const IMAGE_GEN_MODELS = [
    { value: "doubao", label: "豆包·即梦 4.5", badge: "默认", description: "风格化能力强 (T2I)" },
    { value: "wan2.6-t2i", label: "Wan 2.6 T2I", badge: "写实", description: "通义万相 2.6 (T2I)" },
    { value: "models/gemini-3-flash-preview", label: "Gemini 3 Flash", badge: "快速", description: "快速生成 (T2I)" },
    { value: "models/gemini-3-pro-image-preview", label: "Gemini 3 Pro Image", badge: "高质量", description: "高保真 (T2I)" },
];

export const IMAGE_EDIT_MODELS = [
    { value: "doubao-seededit-3-0-i2i", label: "豆包·即梦 3.0 编辑", badge: "推荐", description: "定向编辑，保持一致性 (I2I)" },
];


export const VIDEO_MODELS = [
    { value: "wan2.6-i2v", label: "Wan 2.6 I2V", badge: "推荐", description: "通义万相 2.6 (高保真)" },
    { value: "volcengine-seedance", label: "豆包 Seedance 1.5", badge: "推荐", description: "最高品质，首尾帧约束" },
    { value: "seedance-1-0-pro", label: "豆包 Seedance 1.0", badge: "极速", description: "快速生成" },
    { value: "volcengine-seedance-pro-fast", label: "豆包 Seedance Fast", badge: "极速", description: "极速生成，无首尾帧" },
    { value: "sora-2", label: "OpenAI Sora 2", badge: "4-12s", description: "官方 Sora 2" },
    { value: "gptproto-sora2", label: "Sora 2 Pro 智能", badge: "智能", description: "Sora 2 代理服务" },
    { value: "gptproto-sora2-pro", label: "Sora 2 Pro 智能", badge: "高质量", description: "自动选择最优 API 格式" },
    { value: "gptproto-sora2-reverse", label: "Sora 2 Reverse", badge: "长视频", description: "支持角色参考 (10-15s)" },
    { value: "gptproto-sora2-pro-reverse", label: "Sora 2 Pro Reverse", badge: "长视频", description: "最长 25 秒 + 角色一致性" },
    { value: "local-ffmpeg", label: "镜头动效 (本地)", badge: "基础", description: "基于图片生成运镜" },
];

export const TTS_MODELS = [
    { value: "volcengine", label: "火山引擎", badge: "推荐", description: "豆包语音大模型" },
    { value: "qwen3-tts-flash", label: "Qwen3 TTS", badge: "多方言", description: "通义千问语音 (多语言/方言)" },
    { value: "gemini", label: "Gemini", badge: "多语言", description: "Google Gemini TTS" },
];

export const DEFAULT_VIDEO_MODEL = "volcengine-seedance";
export const DEFAULT_IMAGE_MODEL = "doubao";
export const DEFAULT_IMAGE_EDIT_MODEL = "doubao-seededit-3-0-i2i";
export const DEFAULT_TTS_MODEL = "volcengine";

export const IMAGE_RESOLUTIONS = [
    { value: "1K", label: "1K", badge: "标准" },
    { value: "2K", label: "2K", badge: "高清" },
    { value: "4K", label: "4K", badge: "超高清" },
];
