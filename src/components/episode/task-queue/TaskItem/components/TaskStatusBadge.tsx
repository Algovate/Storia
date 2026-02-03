import { Badge } from "@/components/ui";
import { Layers } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { statusConfig } from "@/config/task";
import type { AsyncTask } from "@/types/task";
import type { TaskMetadata } from "../utils";

interface TaskStatusBadgeProps {
    statusKey: string;
    task: AsyncTask;
    metadata: TaskMetadata;
}

export function TaskStatusBadge({ statusKey, task, metadata }: TaskStatusBadgeProps) {
    const status = statusConfig[statusKey as keyof typeof statusConfig] || statusConfig.PENDING;

    const statusVariant = task.status === "SUCCEEDED"
        ? "success"
        : task.status === "FAILED"
            ? "error"
            : task.status === "CANCELLED"
                ? "outline"
                : "warning";

    return (
        <div className="flex items-center gap-2 flex-wrap">
            {/* Status Text Badge */}
            <Badge variant={statusVariant} className="h-5 px-2 text-[10px]">
                {status.label}
            </Badge>

            {/* Model Badge */}
            {task.model && (
                <Badge variant="outline" className="h-5 px-2 text-[10px] font-normal border-muted text-muted-foreground/80">
                    {task.model.replace('volcengine-', '').replace('local-', '')}
                </Badge>
            )}

            {/* Batch Badge */}
            {metadata.batchId && (
                <Badge variant="outline" className="h-5 px-2 text-[10px] font-normal border-muted text-muted-foreground/80 flex items-center gap-1">
                    <Layers className="h-3 w-3" />
                    批量
                </Badge>
            )}

            {/* SubType Badge */}
            {metadata.subType && (
                <Badge variant="outline" className="h-5 px-2 text-[10px] font-normal border-muted text-muted-foreground/80">
                    {metadata.subType}
                </Badge>
            )}
        </div>
    );
}

export function TaskStatusIcon({ statusKey }: { statusKey: string }) {
    const status = statusConfig[statusKey as keyof typeof statusConfig] || statusConfig.PENDING;

    return (
        <div className={cn("p-1.5 rounded-full shrink-0 mt-0.5", status.bg)}>
            <status.icon className={cn("h-3.5 w-3.5", status.color, status.spinning && "animate-spin")} />
        </div>
    );
}
