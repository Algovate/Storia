import { useState, useMemo, useEffect } from "react";
import { Card, CardContent, Badge, Button, Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui";
import { RefreshCw, Video, ChevronDown, ChevronUp, Filter } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AsyncTask } from "@/types/task";
import { useTaskQueue } from "@/hooks/useTaskQueue";
import { ActiveTaskList } from "./task-queue/ActiveTaskList";
import { HistoryTaskList } from "./task-queue/HistoryTaskList";
import { typeConfig } from "@/config/task";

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
    const [filterType, setFilterType] = useState<string>("ALL");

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
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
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
                            <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> :
                            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                        }
                    </div>
                </div>

                {isExpanded && (
                    <CardContent className="p-0 border-t">
                        {/* Active Tasks Tab */}
                        <TabsContent value="active" className="m-0 focus-visible:ring-0">
                            <ActiveTaskList tasks={activeTasks} />
                        </TabsContent>

                        {/* History Tasks Tab */}
                        <TabsContent value="history" className="m-0 focus-visible:ring-0">
                            <HistoryTaskList tasks={historyTasks} filterType={filterType} />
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
        </Card>
    );
}
