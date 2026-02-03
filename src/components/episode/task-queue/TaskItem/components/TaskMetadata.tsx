import { Video } from "lucide-react";
import { typeConfig } from "@/config/task";
import type { AsyncTask } from "@/types/task";
import { getTaskTarget, TaskMetadata as TaskMetadataType } from "../utils";

interface TaskMetadataProps {
    task: AsyncTask;
    metadata: TaskMetadataType;
}

export function TaskMetadata({ task, metadata }: TaskMetadataProps) {
    const typeInfo = typeConfig[task.type] || { label: task.type, icon: Video };
    const TypeIcon = typeInfo.icon;
    const taskTarget = getTaskTarget(task, metadata);

    return (
        <>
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
            </div>

            {taskTarget && (
                <div className="mt-1 text-xs text-muted-foreground">
                    目标: <span className="text-foreground/90">{taskTarget}</span>
                </div>
            )}
        </>
    );
}

interface TaskProgressProps {
    task: AsyncTask;
}

export function TaskProgress({ task }: TaskProgressProps) {
    if (task.status === "RUNNING") {
        return (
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
        );
    }

    if (task.status === "PENDING") {
        return (
            <div className="mt-2 text-[10px] text-muted-foreground">
                进度 排队中
            </div>
        );
    }

    return null;
}
