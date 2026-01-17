import { useState, useMemo, useEffect } from "react";
import { Card, CardContent, Badge, Button, Tabs, TabsList, TabsTrigger, TabsContent, ConfirmDialog, useToast } from "@/components/ui";
import { RefreshCw, Video, ChevronDown, ChevronUp, Filter, Trash2 } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { AsyncTask } from "@/types/task";
import { useTaskQueue } from "@/hooks/useTaskQueue";
import { ActiveTaskList } from "./task-queue/ActiveTaskList";
import { HistoryTaskList } from "./task-queue/HistoryTaskList";
import { typeConfig } from "@/config/task";

interface TaskQueuePanelProps {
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
    const [showClearDialog, setShowClearDialog] = useState(false);
    const [isClearing, setIsClearing] = useState(false);
    const toast = useToast();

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

    // Clear tasks handler
    const handleClearTasks = async () => {
        setIsClearing(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/tasks?confirm=true`, {
                method: "DELETE",
            });

            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.error || "清空任务失败");
            }

            const data = await res.json();
            toast.success(data.message || `已清空 ${data.deleted || 0} 个任务`);
            setShowClearDialog(false);

            // Refresh tasks immediately
            await fetchTasks();
        } catch (err) {
            console.error("Failed to clear tasks:", err);
            toast.error(err instanceof Error ? err.message : "清空任务时出现错误");
        } finally {
            setIsClearing(false);
        }
    };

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
                <div
                    className={cn(
                        "flex items-center gap-2 cursor-pointer hover:bg-muted/30 transition-colors",
                        isExpanded ? "px-3 py-2" : "px-3 py-1.5" // Smaller padding when collapsed
                    )}
                    onClick={() => setIsExpanded(!isExpanded)}
                >
                    <div className="flex items-center gap-2 min-w-0 shrink-0">
                        <div className="relative">
                            <Video className="h-3.5 w-3.5 text-primary/80" />
                            {activeTasks.length > 0 && (
                                <span className="absolute -top-1 -right-1 flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
                                </span>
                            )}
                        </div>
                        {isExpanded ? (
                            <span className="font-medium text-xs">任务队列</span>
                        ) : (
                            <span className="text-[11px] text-muted-foreground">任务队列</span>
                        )}
                        {activeTasks.length > 0 && (
                            <Badge variant="secondary" className="h-4 px-1.5 text-[9px] bg-blue-500/10 text-blue-600 hover:bg-blue-500/20">
                                运行中 {activeTasks.length}
                            </Badge>
                        )}
                    </div>
                    {!isExpanded && stats && (
                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground/70" onClick={(e) => e.stopPropagation()}>
                            <span>成功 {stats.succeeded}</span>
                            <span className="text-muted-foreground/40">·</span>
                            <span>失败 {stats.failed}</span>
                        </div>
                    )}
                    {isExpanded && activeTab === "history" && (
                        <div className="flex-1 overflow-x-auto hide-scrollbar" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center gap-1.5">
                                <Filter className="h-3 w-3 text-muted-foreground/60 mr-1 shrink-0" />
                                {["ALL", ...Object.keys(typeConfig)].map(type => {
                                    const isActive = filterType === type;
                                    const label = type === "ALL" ? "全部" : typeConfig[type]?.label || type;
                                    return (
                                        <button
                                            key={type}
                                            onClick={() => setFilterType(type)}
                                            className={cn(
                                                "px-2 py-0.5 rounded-full text-[10px] font-medium transition-colors whitespace-nowrap shrink-0",
                                                isActive
                                                    ? "bg-primary text-primary-foreground"
                                                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                                            )}
                                        >
                                            {label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                    <div className="flex items-center gap-1 ml-auto">
                        {isExpanded && (
                            <div className="mr-1" onClick={(e) => e.stopPropagation()}>
                                <TabsList className="h-6 flex items-center gap-1 p-0.5 bg-muted/60">
                                    <TabsTrigger value="active" className="text-[10px] h-5 px-2 data-[state=active]:bg-background data-[state=active]:shadow-sm">
                                        运行中 ({activeTasks.length})
                                    </TabsTrigger>
                                    <TabsTrigger value="history" className="text-[10px] h-5 px-2 data-[state=active]:bg-background data-[state=active]:shadow-sm">
                                        历史
                                    </TabsTrigger>
                                </TabsList>
                            </div>
                        )}
                        {isExpanded && tasks.length > 0 && (
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 text-muted-foreground hover:text-destructive"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setShowClearDialog(true);
                                }}
                                disabled={isClearing}
                                title="清空任务队列"
                            >
                                <Trash2 className="h-3 w-3" />
                            </Button>
                        )}
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={(e) => {
                                e.stopPropagation();
                                pollTasks();
                            }}
                            disabled={isPolling}
                        >
                            <RefreshCw className={cn("h-3 w-3 text-muted-foreground", isPolling && "animate-spin")} />
                        </Button>
                        {isExpanded ?
                            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> :
                            <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
                        }
                    </div>
                </div>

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
