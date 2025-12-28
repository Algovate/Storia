import { useState, useMemo, useEffect } from "react";
import { Card, CardContent, Badge, Button, Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui";
import { RefreshCw, Video, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AsyncTask } from "@/types/task";
import { useTaskQueue } from "@/hooks/useTaskQueue";
import { ActiveTaskList } from "./task-queue/ActiveTaskList";
import { HistoryTaskList } from "./task-queue/HistoryTaskList";

interface TaskQueuePanelProps {
    projectId: string;
    onTaskComplete?: (task: AsyncTask) => void;
    pollInterval?: number; // in ms, default 5000
    lastUpdate?: number; // External trigger to refresh tasks
}

export function TaskQueuePanel({ projectId, onTaskComplete, pollInterval = 5000, lastUpdate }: TaskQueuePanelProps) {
    const {
        tasks,
        stats,
        isPolling,
        lastPolled,
        pollTasks,
        activeTasks
    } = useTaskQueue({
        projectId,
        pollInterval,
        onTaskComplete,
        lastUpdate
    });

    const [isExpanded, setIsExpanded] = useState(false); // Default to collapsed (mini mode)
    const [activeTab, setActiveTab] = useState("active");

    // Automatically expand and switch to active tab when new tasks start
    useEffect(() => {
        if (lastUpdate) {
            setActiveTab("active");
            setIsExpanded(true);
        }
    }, [lastUpdate]);

    // Derived completed tasks for history
    const historyTasks = useMemo(() =>
        tasks.filter(t => t.status === "SUCCEEDED" || t.status === "FAILED"),
        [tasks]
    );

    // Don't render if no tasks ever
    if (tasks.length === 0) {
        return null;
    }

    return (
        <Card className={cn(
            "border shadow-sm bg-card/50 backdrop-blur-sm transition-all",
            !isExpanded && "bg-card/80" // Slightly more visible when collapsed
        )}>
            <div
                className={cn(
                    "flex items-center justify-between cursor-pointer hover:bg-muted/30 transition-colors",
                    isExpanded ? "p-3" : "p-2 px-3" // Smaller padding when collapsed
                )}
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="flex items-center gap-2">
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
                        <span className="font-medium text-sm">任务队列</span>
                    ) : (
                        // Mini mode: just show count
                        <span className="text-xs text-muted-foreground">
                            {activeTasks.length > 0 ? `${activeTasks.length} 任务` : '队列'}
                        </span>
                    )}
                    {isExpanded && activeTasks.length > 0 && (
                        <Badge variant="secondary" className="h-5 px-1.5 text-[10px] bg-blue-500/10 text-blue-600 hover:bg-blue-500/20">
                            {activeTasks.length} 进行中
                        </Badge>
                    )}
                </div>
                <div className="flex items-center gap-1">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={(e) => {
                            e.stopPropagation();
                            pollTasks();
                        }}
                        disabled={isPolling}
                    >
                        <RefreshCw className={cn("h-3.5 w-3.5 text-muted-foreground", isPolling && "animate-spin")} />
                    </Button>
                    {isExpanded ?
                        <ChevronUp className="h-4 w-4 text-muted-foreground" /> :
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    }
                </div>
            </div>

            {isExpanded && (
                <CardContent className="p-0 border-t">
                    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                        <div className="px-3 py-2 border-b bg-muted/20">
                            <TabsList className="w-full h-8 grid grid-cols-2 p-0.5 bg-muted/60">
                                <TabsTrigger value="active" className="text-xs h-7 data-[state=active]:bg-background data-[state=active]:shadow-sm">
                                    运行中 ({activeTasks.length})
                                </TabsTrigger>
                                <TabsTrigger value="history" className="text-xs h-7 data-[state=active]:bg-background data-[state=active]:shadow-sm">
                                    历史记录
                                </TabsTrigger>
                            </TabsList>
                        </div>

                        {/* Active Tasks Tab */}
                        <TabsContent value="active" className="m-0 focus-visible:ring-0">
                            <ActiveTaskList tasks={activeTasks} />
                        </TabsContent>

                        {/* History Tasks Tab */}
                        <TabsContent value="history" className="m-0 focus-visible:ring-0">
                            <HistoryTaskList tasks={historyTasks} />
                        </TabsContent>

                    </Tabs>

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
        </Card>
    );
}

