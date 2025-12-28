import { useState, useMemo, useEffect } from "react";
import { Card, CardContent, Badge, Button } from "@/components/ui";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/Tabs";
import { CheckCircle, RefreshCw, Video, ChevronDown, ChevronUp, Filter } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AsyncTask } from "@/types/task";
import { useTaskQueue } from "@/hooks/useTaskQueue";
import { TaskItem } from "./TaskItem";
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

    const [isExpanded, setIsExpanded] = useState(true);
    const [activeTab, setActiveTab] = useState("active");
    const [filterType, setFilterType] = useState<string>("ALL");

    // Automatically expand and switch to active tab when new tasks start
    useEffect(() => {
        if (activeTasks.length > 0 && !isExpanded) {
            // Optional: Auto-expand logic if desired, but maybe too intrusive?
            // setIsExpanded(true); 
        }
        if (lastUpdate) {
            setActiveTab("active");
            setIsExpanded(true);
        }
    }, [activeTasks.length, lastUpdate, isExpanded]);

    const historyTasks = useMemo(() => {
        let filtered = tasks.filter(t => t.status === "SUCCEEDED" || t.status === "FAILED");
        if (filterType !== "ALL") {
            filtered = filtered.filter(t => t.type === filterType);
        }
        return filtered;
    }, [tasks, filterType]);

    // Don't render if no tasks ever
    if (tasks.length === 0) {
        return null;
    }

    return (
        <Card className="border shadow-sm bg-card/50 backdrop-blur-sm">
            <div
                className="p-3 flex items-center justify-between cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="flex items-center gap-2.5">
                    <div className="relative">
                        <Video className="h-4 w-4 text-primary/80" />
                        {activeTasks.length > 0 && (
                            <span className="absolute -top-1 -right-1 flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
                            </span>
                        )}
                    </div>
                    <span className="font-medium text-sm">任务队列</span>
                    {activeTasks.length > 0 && (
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
                            {activeTasks.length === 0 ? (
                                <div className="py-8 text-center text-muted-foreground">
                                    <div className="bg-muted/30 w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-2">
                                        <CheckCircle className="h-5 w-5 text-muted-foreground/40" />
                                    </div>
                                    <p className="text-xs font-medium">暂无进行中的任务</p>
                                    <p className="text-[10px] text-muted-foreground/60 mt-0.5">新的生成任务将只出现在这里</p>
                                </div>
                            ) : (
                                <div className="max-h-[300px] overflow-y-auto">
                                    {activeTasks.map(task => (
                                        <TaskItem key={task.id} task={task} />
                                    ))}
                                </div>
                            )}
                        </TabsContent>

                        {/* History Tasks Tab */}
                        <TabsContent value="history" className="m-0 focus-visible:ring-0">
                            {/* Filter Bar */}
                            <div className="px-3 py-2 flex items-center gap-1.5 overflow-x-auto border-b hide-scrollbar">
                                <Filter className="h-3 w-3 text-muted-foreground/60 mr-1 shrink-0" />
                                {["ALL", "VIDEO_GENERATION", "AUDIO_GENERATION", "PANEL_GENERATION"].map(type => {
                                    const isActive = filterType === type;
                                    const label = type === "ALL" ? "全部" : typeConfig[type]?.label || type;
                                    return (
                                        <button
                                            key={type}
                                            onClick={() => setFilterType(type)}
                                            className={cn(
                                                "px-2 py-0.5 rounded-full text-[10px] font-medium transition-colors whitespace-nowrap",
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

                            {/* List */}
                            <div className="max-h-[300px] overflow-y-auto min-h-[150px]">
                                {historyTasks.length === 0 ? (
                                    <div className="py-8 text-center text-muted-foreground">
                                        <p className="text-xs">暂无{filterType !== 'ALL' ? '相关' : ''}记录</p>
                                    </div>
                                ) : (
                                    <>
                                        {historyTasks.slice(0, 20).map(task => (
                                            <TaskItem key={task.id} task={task} />
                                        ))}
                                        {historyTasks.length > 20 && (
                                            <div className="py-2 text-center border-t border-dashed">
                                                <span className="text-[10px] text-muted-foreground/60">
                                                    仅显示最近 20 条记录
                                                </span>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </TabsContent>

                    </Tabs>

                    {/* Footer Status */}
                    {lastPolled && (
                        <div className="px-3 py-1.5 bg-muted/20 border-t flex justify-between items-center">
                            <span className="text-[10px] text-muted-foreground">
                                {stats ? `累计: ${stats.total}, 成功: ${stats.succeeded}, 失败: ${stats.failed}` : ''}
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
