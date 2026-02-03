import { cn } from "@/lib/infra/utils";
import type { AsyncTask } from "@/types/task";
import { getResultAction, TaskMetadata } from "../utils";

interface TaskActionButtonsProps {
    task: AsyncTask;
    metadata: TaskMetadata;
    resultSummary: string | null;
}

export function TaskActionButtons({ task, metadata, resultSummary }: TaskActionButtonsProps) {
    const resultAction = getResultAction(task, metadata);

    return (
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
    );
}
