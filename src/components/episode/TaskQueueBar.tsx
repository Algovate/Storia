import { useMemo, useState } from "react";
import { Activity, History, RefreshCw } from "lucide-react";
import { Badge, Button, Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui";
import { useTaskQueue } from "@/hooks/useTaskQueue";
import type { AsyncTask, TaskStats } from "@/types/task";
import { cn } from "@/lib/infra/utils";
import { TaskQueuePanel } from "./task-queue/TaskQueuePanel";

interface TaskQueueBarProps {
    episodeId: string;
    lastUpdate?: number;
    onTaskComplete?: (task: AsyncTask) => void;
    onTaskClick?: (task: AsyncTask) => void;
    pollInterval?: number;
    placement?: "top" | "bottom";
    id?: string;
}

export function TaskQueueBar({
    episodeId,
    lastUpdate,
    onTaskComplete,
    onTaskClick,
    pollInterval = 5000,
    placement = "top",
    id,
}: TaskQueueBarProps) {
    const { tasks, stats, activeTasks, isPolling, pollTasks } = useTaskQueue({
        episodeId,
        pollInterval,
        onTaskComplete,
        lastUpdate,
    });
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);

    const derivedStats = useMemo<TaskStats>(() => {
        if (stats) return stats;
        const pending = tasks.filter((task) => task.status === "PENDING").length;
        const running = tasks.filter((task) => task.status === "RUNNING").length;
        const succeeded = tasks.filter((task) => task.status === "SUCCEEDED").length;
        const failed = tasks.filter((task) => task.status === "FAILED").length;
        return {
            total: tasks.length,
            pending,
            running,
            succeeded,
            failed,
        };
    }, [stats, tasks]);

    if (tasks.length === 0) {
        return null;
    }

    const hasActive = activeTasks.length > 0;
    const failedCount = derivedStats.failed;

    return (
        <>
            <div
                id={id}
                className={cn(
                    "shrink-0 w-full bg-muted/20 backdrop-blur-sm border-border/60",
                    placement === "bottom" ? "border-t" : "border-b"
                )}
            >
                <div className="flex items-center gap-3 px-4 py-2 text-xs">
                    <div className="flex items-center gap-2">
                        <span className={cn(
                            "flex h-2 w-2 rounded-full",
                            hasActive ? "bg-blue-500 animate-pulse" : "bg-muted-foreground/40"
                        )} />
                        <span className="font-medium text-foreground">任务队列</span>
                        {hasActive && (
                            <Badge variant="secondary" className="h-5 px-2 text-[10px]">
                                进行中 {activeTasks.length}
                            </Badge>
                        )}
                        {failedCount > 0 && (
                            <Badge variant="error" className="h-5 px-2 text-[10px]">
                                失败 {failedCount}
                            </Badge>
                        )}
                    </div>
                    <div className="ml-auto flex items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="hidden sm:inline">
                            累计 {derivedStats.total} · 成功 {derivedStats.succeeded}
                        </span>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-[11px]"
                            onClick={() => setIsHistoryOpen(true)}
                        >
                            <History className="mr-1 h-3 w-3" />
                            历史
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-[11px]"
                            onClick={pollTasks}
                            disabled={isPolling}
                        >
                            <RefreshCw className={cn("mr-1 h-3 w-3", isPolling && "animate-spin")} />
                            刷新
                        </Button>
                    </div>
                </div>
            </div>

            <Dialog open={isHistoryOpen} onOpenChange={setIsHistoryOpen}>
                <DialogContent className="max-w-3xl p-4">
                    <DialogHeader className="pb-2">
                        <DialogTitle className="text-base font-semibold flex items-center gap-2">
                            <Activity className="h-4 w-4 text-muted-foreground" />
                            任务历史
                        </DialogTitle>
                    </DialogHeader>
                    <TaskQueuePanel
                        episodeId={episodeId}
                        lastUpdate={lastUpdate}
                        onTaskComplete={onTaskComplete}
                        onTaskClick={onTaskClick}
                        placement="inline"
                        defaultExpanded
                        defaultTab="history"
                    />
                </DialogContent>
            </Dialog>
        </>
    );
}
