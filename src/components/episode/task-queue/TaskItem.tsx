"use client";

import { Badge } from "@/components/ui";
import { Clock, Video, Download, ExternalLink, Image as ImageIcon, Music, User, Mic, Layers, ListTodo, X } from "lucide-react";
import { cn, formatRelativeTime, formatDuration } from "@/lib/utils";
import type { AsyncTask } from "@/types/task";
import { statusConfig, typeConfig } from "@/config/task";

function truncateText(text: string, maxLength: number): string {
    if (text.length <= maxLength) return text;
    return `${text.slice(0, Math.max(0, maxLength - 1))}…`;
}

interface TaskMetadata {
    format?: string;
    result?: string | { message?: string; sceneCount?: number; panelCount?: number };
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
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [key: string]: any;
}

// Get result action based on task type
function getResultAction(task: AsyncTask): { label: string; icon: typeof Download | typeof ImageIcon; action: 'download' | 'open' | 'none'; isError?: boolean } | null {
    if (!task.resultUrl) return null;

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

    // Allow viewing result if URL exists, even if failed (e.g. rejected panels)
    // checking status !== SUCCEEDED to mark it differently if needed
    const isError = task.status !== "SUCCEEDED";

    switch (task.type) {
        case "VIDEO_STITCH":
            return { label: "下载视频", icon: Download, action: 'download' };
        case "VIDEO_GENERATION":
            return { label: "查看视频", icon: Video, action: 'open' };
        case "EXPORT_GENERATION": {
            const format = metadata?.format;
            const isHtml = format === "webtoon";
            return {
                label: isHtml ? "打开预览" : "下载文件",
                icon: isHtml ? ExternalLink : Download,
                action: isHtml ? "open" : "download",
            };
        }
        case "THUMBNAIL_GENERATION":
        case "PANEL_GENERATION":
        case "IMAGE_GENERATION":
            return { label: isError ? "查看生成结果" : "查看图片", icon: ImageIcon, action: 'open', isError };
        case "AUDIO_GENERATION":
            return { label: "播放音频", icon: Mic, action: 'open' };
        case "BGM_GENERATION":
        case "SFX_GENERATION":
            return { label: "播放音频", icon: Music, action: 'open' };
        default:
            return task.resultUrl ? { label: "查看结果", icon: ExternalLink, action: 'open' } : null;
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
            const message = typeof result === 'object' && result !== null ? result.message : null;
            if (message) return String(message);

            const sceneCount = (typeof result === 'object' && result !== null ? result.sceneCount : undefined) ?? metadata?.sceneCount;
            const panelCount = (typeof result === 'object' && result !== null ? result.panelCount : undefined) ?? metadata?.panelCount;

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
    const resultSummary = !resultAction && isTerminal ? getResultSummary(task, metadata) : null;

    return (
        <div
            onClick={onClick}
            className={cn(
                "group grid grid-cols-[auto_1fr_auto] items-center gap-3 py-2 px-3 border-b last:border-0 transition-colors",
                onClick ? "cursor-pointer hover:bg-muted/60" : "hover:bg-muted/40"
            )}
        >
            {/* Status Icon */}
            <div className={cn("p-1.5 rounded-full shrink-0", status.bg)}>
                <status.icon className={cn("h-3.5 w-3.5", status.color, status.spinning && "animate-spin")} />
            </div>

            {/* Main Info - single line */}
            <div className="min-w-0 flex items-center gap-3 text-xs">
                <span className="font-medium text-foreground flex items-center gap-1.5 shrink-0">
                    <TypeIcon className="h-3 w-3 text-muted-foreground/70" />
                    {typeInfo.label}
                </span>

                {/* Panel Number */}
                {task.panel && (
                    <span className="text-muted-foreground flex items-center gap-1 shrink-0">
                        <span className="text-muted-foreground/60">#</span>
                        {task.panel.order + 1}
                    </span>
                )}

                {/* Video Generation specific details */}
                {task.type === "VIDEO_GENERATION" && (
                    <div className="flex items-center gap-2 max-w-[40%]">
                        {task.model && (
                            <Badge variant="outline" className="h-4 px-1.5 py-0 text-[9px] text-muted-foreground/80 font-normal border-muted shrink-0">
                                {task.model.replace('volcengine-', '').replace('local-', '')}
                            </Badge>
                        )}
                        {metadata.duration && (
                            <Badge variant="outline" className="h-4 px-1.5 py-0 text-[9px] text-muted-foreground/80 font-normal border-muted shrink-0 gap-0.5">
                                <Clock className="h-2 w-2" />
                                {metadata.duration}s
                            </Badge>
                        )}
                        {metadata.batchId && (
                            <Badge variant="outline" className="h-4 px-1.5 py-0 text-[9px] text-muted-foreground/80 font-normal border-muted shrink-0 gap-1">
                                <Layers className="h-2 w-2" />
                                批量
                            </Badge>
                        )}
                        {metadata.prompt && (
                            <span className="truncate text-[10px] text-muted-foreground/60 italic" title={metadata.prompt}>
                                &quot;{metadata.prompt}&quot;
                            </span>
                        )}
                    </div>
                )}

                {/* Video Stitch Details */}
                {task.type === "VIDEO_STITCH" && (
                    <Badge variant="outline" className="h-4 px-1.5 py-0 text-[9px] text-muted-foreground/80 font-normal border-muted shrink-0">
                        合成视频
                    </Badge>
                )}

                {/* Export Details */}
                {task.type === "EXPORT_GENERATION" && metadata.format && (
                    <Badge variant="outline" className="h-4 px-1.5 py-0 text-[9px] text-muted-foreground/80 font-normal border-muted shrink-0 capitalize">
                        {metadata.format === 'webtoon' ? '条漫 HTML' :
                            metadata.format === 'png' ? '图片 ZIP' :
                                metadata.format === 'audio-zip' ? '音频 ZIP' :
                                    metadata.format === 'video-zip' ? '视频 ZIP' :
                                        metadata.format === 'capcut' ? '剪映草稿' : metadata.format}
                    </Badge>
                )}

                {/* Image/Panel Generation specific details */}
                {(task.type === "PANEL_GENERATION" || task.type === "IMAGE_GENERATION") && (
                    <div className="flex items-center gap-2 max-w-[50%]">
                        {metadata.subType && (
                            <Badge variant="outline" className="h-4 px-1.5 py-0 text-[9px] text-muted-foreground/80 font-normal border-muted shrink-0">
                                {metadata.subType === 'END_FRAME' ? '结束帧' :
                                    metadata.subType === 'CHARACTER_REF' ? '角色参考' :
                                        metadata.subType === 'SCENE_GENERATION' ? '场景生成' : metadata.subType}
                            </Badge>
                        )}
                        {metadata.action && (
                            <span className="truncate text-[10px] text-muted-foreground/70" title={metadata.action}>
                                {metadata.action}
                            </span>
                        )}
                        {metadata.prompt && !metadata.action && (
                            <span className="truncate text-[10px] text-muted-foreground/70" title={metadata.prompt}>
                                {metadata.prompt}
                            </span>
                        )}
                        {metadata.description && !metadata.action && !metadata.prompt && (
                            <span className="truncate text-[10px] text-muted-foreground/70" title={metadata.description}>
                                {metadata.description}
                            </span>
                        )}
                    </div>
                )}

                {/* SFX/BGM specific details */}
                {(task.type === "SFX_GENERATION" || task.type === "BGM_GENERATION") && (
                    <div className="flex items-center gap-2 shrink-0 max-w-[60%]">
                        {metadata.mood && (
                            <Badge variant="outline" className="h-4 px-1.5 py-0 text-[9px] font-normal border-muted shrink-0">
                                {metadata.mood}
                            </Badge>
                        )}
                        {metadata.prompt && (
                            <span className="truncate text-[10px] text-muted-foreground/60 italic max-w-[150px]" title={metadata.prompt}>
                                &quot;{metadata.prompt}&quot;
                            </span>
                        )}
                    </div>
                )}

                {/* AI Analysis specific details */}
                {task.type === "AI_ANALYSIS" && (
                    <div className="flex items-center gap-2 shrink-0">
                        {metadata.scope && (
                            <Badge variant="outline" className="h-4 px-1.5 py-0 text-[9px] font-normal border-muted shrink-0 capitalize">
                                {metadata.scope}
                            </Badge>
                        )}
                        {metadata.panelCount && (
                            <span className="flex items-center gap-1 text-[10px] text-muted-foreground/80">
                                <ListTodo className="h-3 w-3 opacity-70" />
                                分析 {metadata.panelCount} 个分镜
                            </span>
                        )}
                    </div>
                )}

                {/* Audio Task Specific Details */}
                {task.type === "AUDIO_GENERATION" && (
                    <div className="flex items-center gap-2 shrink-0 max-w-[60%]">
                        {/* Type: Dialogue vs Narration */}
                        <Badge variant="outline" className="h-4 px-1.5 py-0 text-[9px] font-normal border-muted shrink-0">
                            {metadata.isNarration ? "旁白" : "对话"}
                        </Badge>

                        {/* Voice */}
                        {metadata.voiceId && (
                            <span className="flex items-center gap-1 text-[10px] text-muted-foreground/80 shrink-0" title={`语音: ${metadata.voiceId}`}>
                                <User className="h-3 w-3 opacity-70" />
                                <span className="truncate max-w-[80px]">{metadata.voiceId}</span>
                            </span>
                        )}

                        {/* Text Preview */}
                        {metadata.text && (
                            <span className="truncate text-[10px] text-muted-foreground/60 italic" title={metadata.text}>
                                &quot;{metadata.text}&quot;
                            </span>
                        )}
                    </div>
                )}

                {/* Error / Result */}
                <span className="min-w-0 text-[10px] truncate flex items-center gap-2 ml-auto">
                    {task.error && (
                        <span className="text-red-500 truncate font-medium" title={task.error}>
                            {task.error}
                        </span>
                    )}
                    {resultAction && (
                        <a
                            href={task.resultUrl!}
                            download={resultAction.action === 'download' ? true : undefined}
                            target={resultAction.action === 'open' ? '_blank' : undefined}
                            rel={resultAction.action === 'open' ? 'noopener noreferrer' : undefined}
                            className={cn(
                                "hover:underline inline-flex items-center gap-1 shrink-0",
                                resultAction.isError ? "text-amber-600 dark:text-amber-500" : "text-primary"
                            )}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <resultAction.icon className="h-3 w-3" />
                            {resultAction.isError && !task.error ? "查看已生成内容" : resultAction.label}
                        </a>
                    )}
                    {!task.error && !resultAction && (
                        resultSummary ? (
                            <span className="text-muted-foreground/80 truncate max-w-[160px]" title={resultSummary}>
                                {resultSummary}
                            </span>
                        ) : (
                            <span className="text-muted-foreground/40">-</span>
                        )
                    )}
                </span>
            </div>

            {/* Right Side: Actions & Time */}
            <div className="flex items-center gap-2 shrink-0">
                {isCancellable && (
                    <button
                        className="p-1 rounded-full text-muted-foreground/60 hover:text-red-500 hover:bg-red-500/10 transition-all opacity-0 group-hover:opacity-100"
                        onClick={(e) => { e.stopPropagation(); onCancel!(task.id); }}
                        title="取消任务"
                    >
                        <X className="h-4 w-4" />
                    </button>
                )}

                <span className={cn("text-[10px] text-muted-foreground", isCancellable && "hidden group-hover:block sm:block")}>
                    {formatRelativeTime(task.createdAt)}
                </span>

                {task.status === "SUCCEEDED" && (
                    <Badge variant="secondary" className="h-4 px-1 text-[9px] bg-green-500/5 text-green-600 hover:bg-green-500/10 gap-0.5">
                        <Clock className="w-2 h-2" />
                        {formatDuration(task.createdAt, task.updatedAt)}
                    </Badge>
                )}
                {task.status === "RUNNING" && typeof task.progress === 'number' && (
                    <Badge variant="secondary" className="h-4 px-1 text-[9px] bg-blue-500/5 text-blue-600 border-blue-200/20">
                        {task.progress}%
                    </Badge>
                )}
            </div>
        </div>
    );
};
