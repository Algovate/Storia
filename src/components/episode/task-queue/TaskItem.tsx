"use client";

import { Badge } from "@/components/ui";
import { Clock, Video, Download, ExternalLink, Image as ImageIcon, Music, Mic, Layers, X } from "lucide-react";
import { cn, formatRelativeTime, formatDuration } from "@/lib/infra/utils";
import { normalizeMediaUrl } from "@/lib/utils/pathUtils";
import type { AsyncTask, StoryTaskResult } from "@/types/task";
import { statusConfig, typeConfig } from "@/config/task";

function truncateText(text: string, maxLength: number): string {
    if (text.length <= maxLength) return text;
    return `${text.slice(0, Math.max(0, maxLength - 1))}…`;
}

interface TaskMetadata {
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
    [key: string]: unknown;
}

// Get result action based on task type
function getResultAction(task: AsyncTask): { label: string; icon: typeof Download | typeof ImageIcon; action: 'download' | 'open' | 'none'; isError?: boolean; url?: string } | null {
    // Parse metadata first to check for fallback URLs
    let metadata: TaskMetadata = {};
    try {
        if (typeof task.metadata === 'string') {
            metadata = JSON.parse(task.metadata);
        } else if (typeof task.metadata === 'object' && task.metadata !== null) {
            metadata = task.metadata as TaskMetadata;
        }
    } catch {
        metadata = {};
    }

    // Get the result URL - prefer resultUrl, fallback to metadata.aiVideoUrl for VIDEO_GENERATION
    let resultUrl = task.resultUrl;
    if (!resultUrl && task.type === "VIDEO_GENERATION" && metadata?.aiVideoUrl) {
        resultUrl = metadata.aiVideoUrl as string;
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

function getResultSummary(task: AsyncTask, metadata: TaskMetadata): string | null {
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
            const message = typeof result === "object" && result !== null ? result.message : null;
            if (message) return String(message);

            const sceneCount = (typeof result === "object" && result !== null ? result.sceneCount : undefined) ?? metadata?.sceneCount;
            const panelCount = (typeof result === "object" && result !== null ? result.panelCount : undefined) ?? metadata?.panelCount;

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

function getTaskTarget(task: AsyncTask, metadata: TaskMetadata): string | null {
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

export const TaskItem = ({ task, onClick, onCancel }: { task: AsyncTask; onClick?: () => void; onCancel?: (taskId: string) => void }) => {
    // Safety check for invalid status
    const status = statusConfig[task.status as keyof typeof statusConfig] || statusConfig.PENDING;
    const typeInfo = typeConfig[task.type] || { label: task.type, icon: Video };
    const TypeIcon = typeInfo.icon;
    const resultAction = getResultAction(task);
    const isCancellable = (task.status === 'PENDING' || task.status === 'RUNNING') && !!onCancel;

    // Parse metadata safely
    let metadata: TaskMetadata = {};
    try {
        if (typeof task.metadata === 'string') {
            metadata = JSON.parse(task.metadata);
        } else if (typeof task.metadata === 'object' && task.metadata !== null) {
            metadata = task.metadata as TaskMetadata;
        }
    } catch (e) {
        // ignore parsing error
    }

    const isTerminal = task.status === "SUCCEEDED" || task.status === "FAILED" || task.status === "CANCELLED";
    const resultSummary = isTerminal ? getResultSummary(task, metadata) : null;
    const taskTarget = getTaskTarget(task, metadata);
    const statusVariant = task.status === "SUCCEEDED"
        ? "success"
        : task.status === "FAILED"
            ? "error"
            : task.status === "CANCELLED"
                ? "outline"
                : "warning";

    return (
        <div
            onClick={onClick}
            className={cn(
                "group border-b last:border-0 transition-colors",
                onClick ? "cursor-pointer hover:bg-muted/60" : "hover:bg-muted/40"
            )}
        >
            <div className="flex items-start gap-3 px-4 py-3">
                <div className={cn("p-1.5 rounded-full shrink-0 mt-0.5", status.bg)}>
                    <status.icon className={cn("h-3.5 w-3.5", status.color, status.spinning && "animate-spin")} />
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm text-foreground flex items-center gap-1.5">
                            <TypeIcon className="h-3.5 w-3.5 text-muted-foreground/70" />
                            {typeInfo.label}
                        </span>
                        {task.panel && (
                            <span className="text-xs text-muted-foreground">
                                分镜 #{task.panel.order + 1}
                            </span>
                        )}
                        <Badge variant={statusVariant} className="h-5 px-2 text-[10px]">
                            {status.label}
                        </Badge>
                        {task.model && (
                            <Badge variant="outline" className="h-5 px-2 text-[10px] font-normal border-muted text-muted-foreground/80">
                                {task.model.replace('volcengine-', '').replace('local-', '')}
                            </Badge>
                        )}
                        {metadata.batchId && (
                            <Badge variant="outline" className="h-5 px-2 text-[10px] font-normal border-muted text-muted-foreground/80 flex items-center gap-1">
                                <Layers className="h-3 w-3" />
                                批量
                            </Badge>
                        )}
                        {metadata.subType && (
                            <Badge variant="outline" className="h-5 px-2 text-[10px] font-normal border-muted text-muted-foreground/80">
                                {metadata.subType}
                            </Badge>
                        )}
                    </div>

                    {taskTarget && (
                        <div className="mt-1 text-xs text-muted-foreground">
                            目标: <span className="text-foreground/90">{taskTarget}</span>
                        </div>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        {task.error && (
                            <span className="text-red-500 font-medium" title={task.error}>
                                失败原因: {task.error}
                            </span>
                        )}
                        {!task.error && task.status === "FAILED" && (
                            <span className="text-red-500 font-medium">
                                失败原因: 未提供
                            </span>
                        )}
                        {!task.error && resultSummary && task.status !== "FAILED" && (
                            <span className="text-muted-foreground/80" title={resultSummary}>
                                结果: {resultSummary}
                            </span>
                        )}
                        {resultAction && (
                            <a
                                href={resultAction.url || task.resultUrl!}
                                download={resultAction.action === 'download' ? true : undefined}
                                target={resultAction.action === 'open' ? '_blank' : undefined}
                                rel={resultAction.action === 'open' ? 'noopener noreferrer' : undefined}
                                className={cn(
                                    "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] hover:bg-muted/60",
                                    resultAction.isError ? "text-amber-600 dark:text-amber-500 border-amber-200/60" : "text-primary border-border/60"
                                )}
                                onClick={(e) => e.stopPropagation()}
                            >
                                <resultAction.icon className="h-3 w-3" />
                                {resultAction.isError && !task.error ? "查看已生成内容" : resultAction.label}
                            </a>
                        )}
                    </div>

                    {task.status === "RUNNING" && (
                        <div className="mt-2">
                            {typeof task.progress === "number" ? (
                                <>
                                    <div className="h-1.5 w-full rounded-full bg-muted/60 overflow-hidden">
                                        <div
                                            className="h-full bg-blue-500 transition-all"
                                            style={{ width: `${Math.min(100, Math.max(0, task.progress))}%` }}
                                        />
                                    </div>
                                    <div className="mt-1 text-[10px] text-muted-foreground">
                                        进度 {task.progress}%
                                    </div>
                                </>
                            ) : (
                                <div className="text-[10px] text-muted-foreground">
                                    进度 处理中
                                </div>
                            )}
                        </div>
                    )}
                    {task.status === "PENDING" && (
                        <div className="mt-2 text-[10px] text-muted-foreground">
                            进度 排队中
                        </div>
                    )}
                </div>

                <div className="flex flex-col items-end gap-2 shrink-0 text-[10px] text-muted-foreground">
                    {isCancellable && (
                        <button
                            className="p-1 rounded-full text-muted-foreground/60 hover:text-red-500 hover:bg-red-500/10 transition-all opacity-0 group-hover:opacity-100"
                            onClick={(e) => { e.stopPropagation(); onCancel!(task.id); }}
                            title="取消任务"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                    <span className={cn(isCancellable && "hidden group-hover:block sm:block")}>
                        {formatRelativeTime(task.createdAt)}
                    </span>
                    {task.status === "SUCCEEDED" && (
                        <Badge variant="secondary" className="h-5 px-2 text-[10px] bg-green-500/5 text-green-600 hover:bg-green-500/10 gap-1">
                            <Clock className="w-3 h-3" />
                            {formatDuration(task.createdAt, task.updatedAt)}
                        </Badge>
                    )}
                </div>
            </div>
        </div>
    );
};
