import { Loader2, CheckCircle, XCircle, Clock, Video, Mic, LayoutDashboard, Image as ImageIcon, Music, Volume2, Film, Download, Sparkles, ListChecks, Ban, BookOpen, FileText } from "lucide-react";

interface StatusConfigItem {
    icon: typeof Clock;
    color: string;
    bg: string;
    label: string;
    spinning?: boolean;
}

export const statusConfig: Record<string, StatusConfigItem> = {
    PENDING: { icon: Clock, color: "text-amber-500", bg: "bg-amber-500/10", label: "等待中" },
    RUNNING: { icon: Loader2, color: "text-blue-500", bg: "bg-blue-500/10", label: "处理中", spinning: true },
    SUCCEEDED: { icon: CheckCircle, color: "text-green-500", bg: "bg-green-500/10", label: "成功" },
    FAILED: { icon: XCircle, color: "text-red-500", bg: "bg-red-500/10", label: "失败" },
    CANCELLED: { icon: Ban, color: "text-gray-500", bg: "bg-gray-500/10", label: "已取消" },
};

export const typeConfig: Record<string, { label: string; icon: typeof Video }> = {
    VIDEO_GENERATION: { label: "视频", icon: Video },
    AUDIO_GENERATION: { label: "配音", icon: Mic },
    PANEL_GENERATION: { label: "分镜", icon: LayoutDashboard },
    IMAGE_GENERATION: { label: "图片", icon: ImageIcon },
    AI_ANALYSIS: { label: "智能导演", icon: LayoutDashboard },
    BGM_GENERATION: { label: "BGM", icon: Music },
    SFX_GENERATION: { label: "音效", icon: Volume2 },
    AUDIO_DIRECTOR_APPLY: { label: "音频计划", icon: ListChecks },
    VIDEO_STITCH: { label: "合成视频", icon: Film },
    THUMBNAIL_GENERATION: { label: "缩略图", icon: ImageIcon },
    EXPORT_GENERATION: { label: "导出", icon: Download },
    ACTION_SEMANTIC: { label: "动作语义", icon: Sparkles },
    SFX_SYNC: { label: "音效同步", icon: ListChecks },
    SFX_CLEAN: { label: "音效清理", icon: ListChecks },
    STORY_GENERATION: { label: "故事生成", icon: BookOpen },
    STORY_PARSING: { label: "故事解析", icon: FileText },
    SERIES_SYNC: { label: "系列同步", icon: Sparkles },
    CHARACTER_SNAPSHOT_BULK: { label: "角色快照", icon: Sparkles },
    SOUND_DESIGN_ANALYSIS: { label: "音效分析", icon: Volume2 },
    ASSET_PROMOTE_BULK: { label: "资源提升", icon: Sparkles },
    ASSET_SYNC_BULK: { label: "资源同步", icon: Sparkles },
};
