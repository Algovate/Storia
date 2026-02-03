import { useState, useMemo, useEffect } from "react";
import { Card, CardContent, Tabs, TabsContent, ConfirmDialog } from "@/components/ui";
import { cn } from "@/lib/infra/utils";
import type { AsyncTask } from "@/types/task";
import { useTaskQueue } from "@/hooks/useTaskQueue";
import { ActiveTaskList } from "../ActiveTaskList";
import { HistoryTaskList } from "../HistoryTaskList";

// Extracted Components & Hooks
import { TaskQueueHeader } from "./components/TaskQueueHeader";
import { useTaskClear } from "./hooks/useTaskClear";

export interface TaskQueuePanelProps {
    episodeId: string;
    onTaskComplete?: (task: AsyncTask) => void;
    onTaskClick?: (task: AsyncTask) => void;
    pollInterval?: number; // in ms, default 5000
    lastUpdate?: number; // External trigger to refresh tasks
    id?: string;
    placement?: "inline" | "floating";
    defaultExpanded?: boolean;
    defaultTab?: "active" | "history";
}

export function TaskQueuePanel({
    episodeId,
    onTaskComplete,
    onTaskClick,
    pollInterval = 5000,
    lastUpdate,
    id,
    placement = "inline",
    defaultExpanded = false,
    defaultTab = "active",
}: TaskQueuePanelProps) {
    const {
        tasks,
        stats,
        isPolling,
        lastPolled,
        pollTasks,
        fetchTasks,
        activeTasks
    } = useTaskQueue({
        episodeId: episodeId,
        pollInterval,
        onTaskComplete,
        lastUpdate
    });

    const [isExpanded, setIsExpanded] = useState(defaultExpanded); // Default to collapsed (mini mode)
    const [activeTab, setActiveTab] = useState<"active" | "history">(defaultTab);
    const [filterType, setFilterType] = useState<string>("ALL");

    // Clear Logic Hook
    const {
        isClearing,
        showClearDialog,
        setShowClearDialog,
        handleClearTasks
    } = useTaskClear({
        episodeId,
        onSuccess: async () => {
            // Refresh tasks immediately
            await fetchTasks();
        }
    });

    // Automatically expand and switch to active tab when new tasks start
    useEffect(() => {
        if (lastUpdate) {
            setActiveTab("active");
            setIsExpanded(true);
        }
    }, [lastUpdate]);

    // Automatically expand when there are active tasks
    useEffect(() => {
        if (activeTasks.length > 0 && !isExpanded) {
            setIsExpanded(true);
            setActiveTab("active");
        }
    }, [activeTasks.length, isExpanded]);

    // Derived completed tasks for history
    const historyTasks = useMemo(() =>
        tasks.filter(t => t.status === "SUCCEEDED" || t.status === "FAILED" || t.status === "CANCELLED"),
        [tasks]
    );

    // Don't render if no tasks ever
    if (tasks.length === 0) {
        return null;
    }

    const card = (
        <Card
            id={id}
            className={cn(
                "border shadow-sm bg-card/50 backdrop-blur-sm transition-all",
                !isExpanded && "bg-card/80" // Slightly more visible when collapsed
            )}
        >
            <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "history" | "active")} className="w-full">
                <TaskQueueHeader
                    isExpanded={isExpanded}
                    onToggleExpand={() => setIsExpanded(!isExpanded)}
                    activeTaskCount={activeTasks.length}
                    tasksCount={tasks.length}
                    stats={stats}
                    activeTab={activeTab}
                    filterType={filterType}
                    onFilterChange={setFilterType}
                    isPolling={isPolling}
                    onPoll={pollTasks}
                    onClearClick={() => setShowClearDialog(true)}
                    isClearing={isClearing}
                />

                {isExpanded && (
                    <CardContent className="p-0 border-t">
                        {/* Active Tasks Tab */}
                        <TabsContent value="active" className="m-0 focus-visible:ring-0">
                            <ActiveTaskList tasks={activeTasks} onTaskClick={onTaskClick} />
                        </TabsContent>

                        {/* History Tasks Tab */}
                        <TabsContent value="history" className="m-0 focus-visible:ring-0">
                            <HistoryTaskList
                                tasks={historyTasks}
                                filterType={filterType}
                                onTaskClick={onTaskClick}
                            />
                        </TabsContent>

                        {/* Footer Status */}
                        {lastPolled && (
                            <div className="px-3 py-1.5 bg-muted/20 border-t flex justify-between items-center">
                                <span className="text-[10px] text-muted-foreground">
                                    {stats ? `累计: ${stats.total}, 成功: ${stats.succeeded}, 失败: ${stats.failed} ` : ''}
                                </span>
                                <span className="text-[10px] text-muted-foreground/60">
                                    更新于 {lastPolled.toLocaleTimeString()}
                                </span>
                            </div>
                        )}
                    </CardContent>
                )}
            </Tabs>

            {/* Clear Tasks Confirmation Dialog */}
            <ConfirmDialog
                open={showClearDialog}
                onClose={() => !isClearing && setShowClearDialog(false)}
                onConfirm={handleClearTasks}
                title="清空任务队列"
                message={`确定要清空此剧集的所有任务吗？此操作无法撤销，将删除所有任务记录（包括运行中、已完成和失败的任务）。`}
                confirmText="清空"
                cancelText="取消"
                variant="destructive"
                isLoading={isClearing}
            />
        </Card>
    );

    if (placement === "floating") {
        return (
            <div className="fixed bottom-4 right-4 z-40 w-[420px] sm:w-[480px] max-w-[calc(100vw-2rem)]">
                {card}
            </div>
        );
    }

    return card;
}
