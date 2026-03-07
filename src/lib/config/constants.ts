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
    { value: "high-angle", label: "高拍", description: "从上往下" },
    { value: "low-angle", label: "仰视", description: "从下往上" },
    { value: "eye-level", label: "平视", description: "视线高度" },
    { value: "extreme-close-up", label: "大特写", description: "极近距离" },
    { value: "medium-wide", label: "中远景", description: "人物与环境" },
    { value: "long-shot", label: "远景", description: "大场景" },
    { value: "dutch", label: "荷兰角", description: "倾斜构图" }, // Add missing type found in schema/builder
    { value: "worm-eye", label: "仰视(虫瞰)", description: "极低角度" }, // Add missing type found in schema/builder
] as const;

// Emotion options for characters
export const EMOTIONS = [
    { value: "happy", label: "开心", emoji: "😊" },
    { value: "sad", label: "难过", emoji: "😢" },
    { value: "angry", label: "生气", emoji: "😠" },
    { value: "surprised", label: "惊讶", emoji: "😮" },
    { value: "scared", label: "害怕", emoji: "😨" },
    { value: "neutral", label: "平静", emoji: "😐" },
    { value: "normal", label: "平常", emoji: "😐" },  // Legacy value mapping to 平静/平常
    { value: "calm", label: "冷静", emoji: "😌" },
    { value: "anxious", label: "焦虑", emoji: "😰" },
    { value: "determined", label: "坚定", emoji: "💪" },
    { value: "confused", label: "困惑", emoji: "🤔" },
] as const;

export const TRANSITION_TYPES = [
    { value: "cut", label: "直切" },
    { value: "fade", label: "淡入" },
    { value: "dissolve", label: "溶解" },
    { value: "wipe", label: "划变" },
] as const;

// Transition labels (derived for backward compatibility / quick lookup)
export const TRANSITION_LABELS: Record<string, string> = {
    'CUT': '直切',
    'DISSOLVE': '溶解',
    'FADE': '淡入',
    'WIPE': '划变',
    // Legacy mapping if needed
    'ZOOM': '推拉',
};

// Camera motions
export const CAMERA_MOTIONS = [
    { value: "static", label: "静止", icon: "□" },
    { value: "zoom_in", label: "推进", icon: "⊕" },
    { value: "zoom_out", label: "拉远", icon: "⊖" },
    { value: "pan_left", label: "左移", icon: "←" },
    { value: "pan_right", label: "右移", icon: "→" },
    { value: "shake", label: "震动", icon: "≋" },
] as const;

// Export format options
export type ExportFormat = "webtoon" | "capcut" | "video-full" | "png" | "audio-zip" | "video-zip" | "video-assets";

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
        label: "剪映工程",
        description: "导出为剪映可导入的工程文件",
    },
    {
        value: "webtoon",
        label: "Webtoon 预览",
        description: "在线预览 HTML 格式",
        requiresImages: true,
    },
    {
        value: "video-assets",
        label: "视频生成素材包",
        description: "导出 Prompt 与参考图 (用于即梦/Kling等)",
        requiresImages: false,
    },
] as const;

// Aspect ratios with resolutions for export and generation
export const ASPECT_RATIOS = [
    { label: "1:1 (正方形)", value: "1:1", width: 1024, height: 1024 },
    { label: "16:9 (横屏)", value: "16:9", width: 1024, height: 576 },
    { label: "9:16 (竖屏)", value: "9:16", width: 576, height: 1024 },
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


export const IMAGE_GEN_MODELS: { value: string; label: string; badge?: string; description?: string }[] = [];

export const IMAGE_EDIT_MODELS: { value: string; label: string; badge?: string; description?: string }[] = [];

export const VIDEO_MODELS: { value: string; label: string; badge?: string; description?: string }[] = [];

export const TTS_MODELS: { value: string; label: string; badge?: string; description?: string }[] = [
    { value: "minimax-tts", label: "MiniMax TTS", badge: "默认", description: "高质量多语种语音合成" }
];

export const DEFAULT_VIDEO_MODEL = "seedance-1-5-pro";
export const DEFAULT_IMAGE_MODEL = "doubao-seedream-5-0";
export const DEFAULT_IMAGE_EDIT_MODEL = "doubao-seededit-3-0-i2i";
export const DEFAULT_TTS_MODEL = "minimax-tts";


export const IMAGE_RESOLUTIONS = [
    { value: "1K", label: "1K", badge: "标准" },
    { value: "2K", label: "2K", badge: "高清" },
    { value: "4K", label: "4K", badge: "超高清" },
];

// UI Constants (from ui-constants.ts)
export const PANEL_UI = {
    LABEL: "分镜",
    UNSAVED: "未保存",
    EDIT: "编辑",
    PENDING_GENERATION: "待生成",
    ACTION_LABEL: "动作描述",
    ACTION_PLACEHOLDER: "描述这个分镜的动作...",
    NO_ACTION_DESCRIPTION: "无动作描述",
    CAMERA_LABEL: "镜头",
    SELECT_PLACEHOLDER: "选择",
    NOT_SET: "未设置",
    EMOTION_LABEL: "情绪",
    DIALOGUE_LABEL: "台词",
    DIALOGUE_PLACEHOLDER: "输入台词...",
    HAS_DIALOGUE: "有台词",
} as const;
