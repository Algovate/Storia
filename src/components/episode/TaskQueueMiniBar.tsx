import { useMemo, useState } from "react";
import { Activity, History, RefreshCw } from "lucide-react";
import { Badge, Button, Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui";
import { useTaskQueue } from "@/hooks/useTaskQueue";
import type { AsyncTask, TaskStats } from "@/types/task";
import { cn } from "@/lib/infra/utils";
import { TaskQueuePanel } from "./task-queue/TaskQueuePanel";

interface TaskQueueMiniBarProps {
    episodeId: string;
    lastUpdate?: number;
    onTaskComplete?: (task: AsyncTask) => void;
    onTaskClick?: (task: AsyncTask) => void;
    pollInterval?: number;
    id?: string;
}

export function TaskQueueMiniBar({
    episodeId,
    lastUpdate,
    onTaskComplete,
    onTaskClick,
    pollInterval = 5000,
    id,
}: TaskQueueMiniBarProps) {
    const { tasks, stats, activeTasks, isPolling, pollTasks } = useTaskQueue({
        episodeId,
        pollInterval,
        onTaskComplete,
        lastUpdate,
    });
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [dialogTab, setDialogTab] = useState<"active" | "history">("history");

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
                className="flex items-center gap-2 rounded-full border border-border/70 bg-muted/30 px-3 py-1 text-[11px] text-muted-foreground shadow-sm"
            >
                <span className={cn(
                    "h-2 w-2 rounded-full",
                    hasActive ? "bg-blue-500 animate-pulse" : "bg-muted-foreground/40"
                )} />
                <span className="font-medium text-foreground">任务</span>
                {hasActive && (
                    <Badge
                        variant="secondary"
                        className="h-5 px-2 text-[10px] cursor-pointer"
                        onClick={() => {
                            setDialogTab("active");
                            setIsHistoryOpen(true);
                        }}
                        title="查看运行中任务"
                    >
                        进行中 {activeTasks.length}
                    </Badge>
                )}
                {failedCount > 0 && (
                    <Badge variant="error" className="h-5 px-2 text-[10px]">
                        失败 {failedCount}
                    </Badge>
                )}
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 sm:hidden"
                    onClick={() => {
                        setDialogTab("history");
                        setIsHistoryOpen(true);
                    }}
                    aria-label="查看任务历史"
                >
                    <History className="h-3 w-3" />
                </Button>
                <div className="hidden sm:flex items-center gap-1">
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[10px]"
                        onClick={() => {
                            setDialogTab("history");
                            setIsHistoryOpen(true);
                        }}
                    >
                        <History className="mr-1 h-3 w-3" />
                        历史
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[10px]"
                        onClick={pollTasks}
                        disabled={isPolling}
                    >
                        <RefreshCw className={cn("mr-1 h-3 w-3", isPolling && "animate-spin")} />
                        刷新
                    </Button>
                </div>
            </div>

            <Dialog open={isHistoryOpen} onOpenChange={setIsHistoryOpen} className="max-w-5xl">
                <DialogContent className="p-0 overflow-hidden">
                    <DialogHeader className="px-4 pt-4 pb-2 border-b bg-muted/10">
                        <DialogTitle className="text-base font-semibold flex items-center gap-2">
                            <Activity className="h-4 w-4 text-muted-foreground" />
                            任务历史
                        </DialogTitle>
                    </DialogHeader>
                    <div className="p-4 max-h-[60vh] overflow-auto">
                        <TaskQueuePanel
                            episodeId={episodeId}
                            lastUpdate={lastUpdate}
                            onTaskComplete={onTaskComplete}
                            onTaskClick={onTaskClick}
                            placement="inline"
                            defaultExpanded
                            defaultTab={dialogTab}
                        />
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
