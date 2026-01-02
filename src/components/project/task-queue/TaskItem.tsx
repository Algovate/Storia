import { Badge } from "@/components/ui";
import { Clock, Video, Download, ExternalLink, Image as ImageIcon, Music, User, Mic, Sparkles, Layers, ListTodo } from "lucide-react";
import { cn, formatRelativeTime, formatDuration } from "@/lib/utils";
import type { AsyncTask } from "@/types/task";
import { statusConfig, typeConfig } from "@/config/task";

// Get result action based on task type
function getResultAction(task: AsyncTask): { label: string; icon: typeof Download | typeof ImageIcon; action: 'download' | 'open' | 'none'; isError?: boolean } | null {
    if (!task.resultUrl) return null;

    let metadata: any = {};
    try {
        if (typeof task.metadata === 'string') {
            metadata = JSON.parse(task.metadata);
        } else if (typeof task.metadata === 'object' && task.metadata !== null) {
            metadata = task.metadata;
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

export const TaskItem = ({ task, onClick }: { task: AsyncTask; onClick?: () => void }) => {
    // Safety check for invalid status
    const status = statusConfig[task.status as keyof typeof statusConfig] || statusConfig.PENDING;
    const typeInfo = typeConfig[task.type] || { label: task.type, icon: Video };
    const TypeIcon = typeInfo.icon;
    const resultAction = getResultAction(task);

    // Parse metadata safely
    let metadata: any = {};
    try {
        if (typeof task.metadata === 'string') {
            metadata = JSON.parse(task.metadata);
        } else if (typeof task.metadata === 'object' && task.metadata !== null) {
            metadata = task.metadata;
        }
    } catch (e) {
        // ignore parsing error
    }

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
                    <>
                        {task.model && (
                            <Badge variant="outline" className="h-4 px-1.5 py-0 text-[9px] text-muted-foreground/80 font-normal border-muted shrink-0">
                                {task.model.replace('volcengine-', '').replace('local-', '')}
                            </Badge>
                        )}
                        {metadata.batchId && (
                            <Badge variant="outline" className="h-4 px-1.5 py-0 text-[9px] text-muted-foreground/80 font-normal border-muted shrink-0 gap-1">
                                <Layers className="h-2 w-2" />
                                批量
                            </Badge>
                        )}
                    </>
                )}

                {/* Image Generation specific details */}
                {(task.type === "PANEL_GENERATION" || task.type === "IMAGE_GENERATION") && metadata.action && (
                    <span className="truncate text-[10px] text-muted-foreground/70 max-w-[200px]" title={metadata.action}>
                        {metadata.action}
                    </span>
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
                                Analyzing {metadata.panelCount} panels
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

                {/* Error / Result / Fallback */}
                <span className="min-w-0 text-[10px] text-muted-foreground/80 truncate flex items-center gap-2">
                    {task.error && (
                        <span className="text-red-500 truncate" title={task.error}>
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
                            {resultAction.label}
                        </a>
                    )}
                    {!task.error && !resultAction && (task.panel?.action ? (
                        <span title={task.panel.action}>{task.panel.action}</span>
                    ) : (
                        "-"
                    ))}
                </span>

                {/* Fallback for handled types that might have errors or results but we want to show them alongside the custom UI */}
                {(task.type === "SFX_GENERATION" || task.type === "BGM_GENERATION" || task.type === "PANEL_GENERATION" || task.type === "IMAGE_GENERATION" || task.type === "AI_ANALYSIS") && (
                    <span className="min-w-0 text-[10px] text-muted-foreground/80 truncate ml-auto mr-auto flex items-center gap-2">
                        {task.error && !resultAction && (
                            <span className="text-red-500 truncate" title={task.error}>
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
                                {resultAction.label}
                            </a>
                        )}
                    </span>
                )}
            </div>

            {/* Right Side: Time/Duration */}
            <div className="flex items-center gap-2 shrink-0">
                <span className="text-[10px] text-muted-foreground">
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
