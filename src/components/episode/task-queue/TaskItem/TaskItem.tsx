"use client";

import { X, Clock } from "lucide-react";
import { cn, formatRelativeTime, formatDuration } from "@/lib/infra/utils";
import { Badge } from "@/components/ui";
import type { AsyncTask } from "@/types/task";
import { TaskMetadata, getResultSummary } from "./utils";

// Components
import { TaskStatusBadge, TaskStatusIcon } from "./components/TaskStatusBadge";
import { TaskMetadata as TaskMetadataDisplay, TaskProgress } from "./components/TaskMetadata";
import { TaskActionButtons } from "./components/TaskActionButtons";

export const TaskItem = ({ task, onClick, onCancel }: { task: AsyncTask; onClick?: () => void; onCancel?: (taskId: string) => void }) => {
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

    return (
        <div
            onClick={onClick}
            className={cn(
                "group border-b last:border-0 transition-colors",
                onClick ? "cursor-pointer hover:bg-muted/60" : "hover:bg-muted/40"
            )}
        >
            <div className="flex items-start gap-3 px-4 py-3">
                <TaskStatusIcon statusKey={task.status} />

                <div className="min-w-0 flex-1">
                    {/* Header: Type, Panel#, Status Badges */}
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                        <TaskMetadataDisplay task={task} metadata={metadata} />
                        <TaskStatusBadge
                            statusKey={task.status}
                            task={task}
                            metadata={metadata}
                        />
                    </div>

                    {/* Actions & Errors */}
                    <TaskActionButtons
                        task={task}
                        metadata={metadata}
                        resultSummary={resultSummary}
                    />

                    {/* Progress Bar (if running) */}
                    <TaskProgress task={task} />
                </div>

                {/* Right Side: Cancel & Time */}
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
