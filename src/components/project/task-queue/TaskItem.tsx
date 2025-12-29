import { Badge } from "@/components/ui";
import { Clock, Video, Download } from "lucide-react";
import { cn, formatRelativeTime, formatDuration } from "@/lib/utils";
import type { AsyncTask } from "@/types/task";
import { statusConfig, typeConfig } from "@/config/task";

export const TaskItem = ({ task }: { task: AsyncTask }) => {
    // Safety check for invalid status
    const status = statusConfig[task.status as keyof typeof statusConfig] || statusConfig.PENDING;
    const typeInfo = typeConfig[task.type] || { label: task.type, icon: Video };
    const TypeIcon = typeInfo.icon;

    return (
        <div className="group flex items-center gap-3 py-2 px-3 border-b last:border-0 hover:bg-muted/40 transition-colors">
            {/* Status Icon */}
            <div className={cn("p-1.5 rounded-full shrink-0", status.bg)}>
                <status.icon className={cn("h-3.5 w-3.5", status.color, status.spinning && "animate-spin")} />
            </div>

            {/* Main Info */}
            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-foreground flex items-center gap-1.5">
                        <TypeIcon className="h-3 w-3 text-muted-foreground/70" />
                        {typeInfo.label}
                    </span>
                    {task.panel && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                            {/* Panel Order Indicator */}
                            <span className="text-muted-foreground/60">#</span>
                            {task.panel.order + 1}
                        </span>
                    )}
                    {task.model && (
                        <Badge variant="outline" className="h-4 px-1.5 py-0 text-[9px] text-muted-foreground/80 font-normal border-muted">
                            {task.model.replace('volcengine-', '').replace('local-', '')}
                        </Badge>
                    )}
                </div>

                {/* Error or Panel Action or Download Link */}
                {task.error ? (
                    <span className="text-[10px] text-red-500 truncate" title={task.error}>
                        {task.error}
                    </span>
                ) : task.status === "SUCCEEDED" && task.resultUrl && task.type === "VIDEO_STITCH" ? (
                    <a
                        href={task.resultUrl}
                        download
                        className="text-[10px] text-primary hover:underline flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <Download className="h-3 w-3" />
                        点击下载完整视频
                    </a>
                ) : task.panel?.action ? (
                    <span className="text-[10px] text-muted-foreground/70 truncate" title={task.panel.action}>
                        {task.panel.action}
                    </span>
                ) : null}
            </div>

            {/* Right Side: Time/Duration */}
            <div className="flex flex-col items-end gap-0.5 shrink-0">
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

