import { Download, ExternalLink, Image as ImageIcon, Video, Mic, Music } from "lucide-react";
import { normalizeMediaUrl } from "@/lib/utils/pathUtils";
import type { AsyncTask, StoryTaskResult } from "@/types/task";

export interface TaskMetadata {
    format?: string;
    result?: StoryTaskResult | { message?: string; sceneCount?: number; panelCount?: number };
    prompt?: string;
    sceneCount?: number;
    panelCount?: number;
    configs?: unknown[];
    configsCount?: number;
    updatedCount?: number;
    actionSemantic?: boolean;
    action?: string;
    mappedCount?: number;
    generatedCount?: number;
    deletedCount?: number;
    prunedCount?: number;
    subType?: string;
    description?: string;
    text?: string;
    mood?: string;
    type?: string;
    duration?: string | number;
    batchId?: string;
    model?: string;
    voiceId?: string;
    isNarration?: boolean;
    error?: string;
    scope?: string;
    aiVideoUrl?: string;
    [key: string]: unknown;
}

export function truncateText(text: string, maxLength: number): string {
    if (text.length <= maxLength) return text;
    return `${text.slice(0, Math.max(0, maxLength - 1))}…`;
}

// Get result action based on task type
export function getResultAction(task: AsyncTask, metadata: TaskMetadata): { label: string; icon: typeof Download | typeof ImageIcon; action: 'download' | 'open' | 'none'; isError?: boolean; url?: string } | null {
    // Get the result URL - prefer resultUrl, fallback to metadata.aiVideoUrl for VIDEO_GENERATION
    let resultUrl = task.resultUrl;
    if (!resultUrl && task.type === "VIDEO_GENERATION" && metadata?.aiVideoUrl) {
        resultUrl = metadata.aiVideoUrl;
    }

    if (!resultUrl) return null;

    // Normalize URL to ensure it's a public URL or remote URL, not an absolute path
    resultUrl = normalizeMediaUrl(resultUrl) || resultUrl;

    // Allow viewing result if URL exists, even if failed (e.g. rejected panels)
    // checking status !== SUCCEEDED to mark it differently if needed
    const isError = task.status !== "SUCCEEDED";

    switch (task.type) {
        case "VIDEO_STITCH":
            return { label: "下载视频", icon: Download, action: 'download', url: resultUrl };
        case "VIDEO_GENERATION":
            return { label: "查看视频", icon: Video, action: 'open', url: resultUrl };
        case "EXPORT_GENERATION": {
            const format = metadata?.format;
            const isHtml = format === "webtoon";
            return {
                label: isHtml ? "打开预览" : "下载文件",
                icon: isHtml ? ExternalLink : Download,
                action: isHtml ? "open" : "download",
                url: resultUrl,
            };
        }
        case "THUMBNAIL_GENERATION":
        case "PANEL_GENERATION":
        case "IMAGE_GENERATION":
            return { label: isError ? "查看生成结果" : "查看图片", icon: ImageIcon, action: 'open', isError, url: resultUrl };
        case "AUDIO_GENERATION":
            return { label: "播放音频", icon: Mic, action: 'open', url: resultUrl };
        case "BGM_GENERATION":
        case "SFX_GENERATION":
            return { label: "播放音频", icon: Music, action: 'open', url: resultUrl };
        default:
            return resultUrl ? { label: "查看结果", icon: ExternalLink, action: 'open', url: resultUrl } : null;
    }
}

export function getResultSummary(task: AsyncTask, metadata: TaskMetadata): string | null {
    if (task.status === "CANCELLED") return "已取消";
    if (task.status === "FAILED" && !task.error) return "失败";

    switch (task.type) {
        case "STORY_GENERATION": {
            const resultText = typeof metadata?.result === "string" ? metadata.result : null;
            if (resultText && resultText.trim()) {
                return `故事: ${truncateText(resultText.trim(), 32)}`;
            }
            if (metadata?.prompt) {
                return `指令: ${truncateText(String(metadata.prompt), 24)}`;
            }
            return "故事生成完成";
        }
        case "STORY_PARSING": {
            const result = metadata?.result;
            const message = typeof result === "object" && result !== null ? (result as any).message : null;
            if (message) return String(message);

            const sceneCount = (typeof result === "object" && result !== null ? (result as any).sceneCount : undefined) ?? metadata?.sceneCount;
            const panelCount = (typeof result === "object" && result !== null ? (result as any).panelCount : undefined) ?? metadata?.panelCount;

            if (typeof sceneCount === "number" || typeof panelCount === "number") {
                const sceneText = typeof sceneCount === "number" ? `${sceneCount} 场景` : "未知场景";
                const panelText = typeof panelCount === "number" ? `${panelCount} 分镜` : "未知分镜";
                return `解析完成: ${sceneText}, ${panelText}`;
            }
            return "故事解析完成";
        }
        case "AI_ANALYSIS": {
            const configsCount = Array.isArray(metadata?.configs)
                ? metadata.configs.length
                : typeof metadata?.configsCount === "number"
                    ? metadata.configsCount
                    : null;
            const panelCount = typeof metadata?.panelCount === "number" ? metadata.panelCount : null;
            if (configsCount !== null && panelCount !== null) {
                return `分析完成: ${configsCount}/${panelCount}`;
            }
            if (configsCount !== null) {
                return `分析完成: ${configsCount} 项配置`;
            }
            return "智能分析完成";
        }
        case "AUDIO_DIRECTOR_APPLY": {
            const updatedCount = metadata?.updatedCount;
            if (typeof updatedCount === "number") {
                return `已应用: ${updatedCount} 分镜`;
            }
            return "音频计划已应用";
        }
        case "ACTION_SEMANTIC": {
            if (metadata?.actionSemantic) return "动作语义已生成";
            if (metadata?.action) return `动作语义: ${truncateText(String(metadata.action), 20)}`;
            return "动作语义完成";
        }
        case "SFX_SYNC": {
            const mappedCount = metadata?.mappedCount;
            const generatedCount = metadata?.generatedCount;
            if (typeof mappedCount === "number" || typeof generatedCount === "number") {
                const mappedText = typeof mappedCount === "number" ? `映射 ${mappedCount}` : null;
                const generatedText = typeof generatedCount === "number" ? `生成 ${generatedCount}` : null;
                return [mappedText, generatedText].filter(Boolean).join(", ");
            }
            return "音效同步完成";
        }
        case "SFX_CLEAN": {
            const deletedCount = metadata?.deletedCount;
            const prunedCount = metadata?.prunedCount;
            if (typeof deletedCount === "number" || typeof prunedCount === "number") {
                const deletedText = typeof deletedCount === "number" ? `删除 ${deletedCount}` : null;
                const prunedText = typeof prunedCount === "number" ? `修剪 ${prunedCount}` : null;
                return [deletedText, prunedText].filter(Boolean).join(", ");
            }
            return "音效清理完成";
        }
        case "THUMBNAIL_GENERATION":
            return "缩略图生成完成";
        case "PANEL_GENERATION":
        case "IMAGE_GENERATION":
            if (metadata?.action) return `画面: ${truncateText(String(metadata.action), 20)}`;
            if (metadata?.prompt) return `提示: ${truncateText(String(metadata.prompt), 20)}`;
            return "图片生成完成";
        case "AUDIO_GENERATION":
            if (metadata?.text) return `台词: ${truncateText(String(metadata.text), 20)}`;
            return "配音生成完成";
        case "BGM_GENERATION":
            if (metadata?.mood) return `BGM: ${metadata.mood}`;
            return "BGM 生成完成";
        case "SFX_GENERATION":
            if (metadata?.type) return `音效: ${metadata.type}`;
            return "音效生成完成";
        case "VIDEO_GENERATION":
            return "视频生成完成";
        case "VIDEO_STITCH":
            return "合成完成";
        case "EXPORT_GENERATION":
            return "导出完成";
        default:
            if (task.panel?.action) return `内容: ${truncateText(task.panel.action, 20)}`;
            return "任务完成";
    }
}

export function getTaskTarget(task: AsyncTask, metadata: TaskMetadata): string | null {
    const action = metadata?.action ?? task.panel?.action;
    const prompt = metadata?.prompt;
    const description = metadata?.description;
    const subType = metadata?.subType;

    switch (task.type) {
        case "STORY_GENERATION":
            if (prompt) return `指令: ${truncateText(String(prompt), 56)}`;
            if (action) return `内容: ${truncateText(String(action), 56)}`;
            return "生成故事内容";
        case "STORY_PARSING": {
            const sceneCount = metadata?.sceneCount;
            const panelCount = metadata?.panelCount;
            if (typeof sceneCount === "number" || typeof panelCount === "number") {
                const sceneText = typeof sceneCount === "number" ? `${sceneCount} 场景` : "未知场景";
                const panelText = typeof panelCount === "number" ? `${panelCount} 分镜` : "未知分镜";
                return `解析剧本: ${sceneText}, ${panelText}`;
            }
            return "解析剧本为分镜";
        }
        case "AI_ANALYSIS": {
            const scope = metadata?.scope;
            const panelCount = metadata?.panelCount;
            if (scope && panelCount) return `范围: ${scope}, 分析 ${panelCount} 个分镜`;
            if (panelCount) return `分析 ${panelCount} 个分镜`;
            return "生成智能配置";
        }
        case "AUDIO_DIRECTOR_APPLY":
            if (typeof metadata?.updatedCount === "number") {
                return `应用到 ${metadata.updatedCount} 个分镜`;
            }
            return "应用音频计划";
        case "ACTION_SEMANTIC":
            if (action) return `动作语义: ${truncateText(String(action), 56)}`;
            return "生成动作语义";
        case "PANEL_GENERATION":
        case "IMAGE_GENERATION":
        case "THUMBNAIL_GENERATION":
            if (subType) return `类型: ${subType} · ${truncateText(String(action || prompt || description || "生成图片"), 56)}`;
            if (action) return `画面: ${truncateText(String(action), 56)}`;
            if (prompt) return `提示: ${truncateText(String(prompt), 56)}`;
            if (description) return `描述: ${truncateText(String(description), 56)}`;
            return "生成图片";
        case "AUDIO_GENERATION": {
            const text = metadata?.text;
            const voiceId = metadata?.voiceId;
            if (text && voiceId) return `台词: ${truncateText(String(text), 48)} · 声线 ${voiceId}`;
            if (text) return `台词: ${truncateText(String(text), 56)}`;
            if (voiceId) return `声线: ${voiceId}`;
            return "生成配音";
        }
        case "BGM_GENERATION":
            if (metadata?.mood) return `氛围: ${metadata.mood}`;
            if (prompt) return `提示: ${truncateText(String(prompt), 56)}`;
            return "生成 BGM";
        case "SFX_GENERATION":
            if (metadata?.type) return `类型: ${metadata.type}`;
            if (prompt) return `提示: ${truncateText(String(prompt), 56)}`;
            return "生成音效";
        case "VIDEO_GENERATION": {
            const duration = metadata?.duration;
            const model = task.model;
            if (duration && model) return `模型 ${model.replace('volcengine-', '').replace('local-', '')} · ${duration}s`;
            if (duration) return `时长 ${duration}s`;
            if (model) return `模型 ${model.replace('volcengine-', '').replace('local-', '')}`;
            return "生成视频";
        }
        case "VIDEO_STITCH":
            return "合成视频";
        case "EXPORT_GENERATION":
            if (metadata?.format) return `格式: ${metadata.format}`;
            return "导出文件";
        case "SFX_SYNC": {
            const mappedCount = metadata?.mappedCount;
            const generatedCount = metadata?.generatedCount;
            if (typeof mappedCount === "number" || typeof generatedCount === "number") {
                const mappedText = typeof mappedCount === "number" ? `映射 ${mappedCount}` : null;
                const generatedText = typeof generatedCount === "number" ? `生成 ${generatedCount}` : null;
                return [mappedText, generatedText].filter(Boolean).join(", ");
            }
            return "同步音效";
        }
        case "SFX_CLEAN": {
            const deletedCount = metadata?.deletedCount;
            const prunedCount = metadata?.prunedCount;
            if (typeof deletedCount === "number" || typeof prunedCount === "number") {
                const deletedText = typeof deletedCount === "number" ? `删除 ${deletedCount}` : null;
                const prunedText = typeof prunedCount === "number" ? `修剪 ${prunedCount}` : null;
                return [deletedText, prunedText].filter(Boolean).join(", ");
            }
            return "清理音效";
        }
        default:
            if (action) return `内容: ${truncateText(String(action), 56)}`;
            return null;
    }
}
