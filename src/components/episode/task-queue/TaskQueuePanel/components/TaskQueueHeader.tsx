import { RefreshCw, Video, ChevronDown, ChevronUp, Filter, Trash2 } from "lucide-react";
import { Badge, Button, TabsList, TabsTrigger } from "@/components/ui";
import { cn } from "@/lib/infra/utils";
import { typeConfig } from "@/config/task";
import type { TaskQueueStats } from "@/hooks/useTaskQueue";

interface TaskQueueHeaderProps {
    isExpanded: boolean;
    onToggleExpand: () => void;
    activeTaskCount: number;
    tasksCount: number;
    stats: TaskQueueStats | null;
    activeTab: "active" | "history";
    filterType: string;
    onFilterChange: (type: string) => void;
    isPolling: boolean;
    onPoll: () => void;
    onClearClick: () => void;
    isClearing: boolean;
}

export function TaskQueueHeader({
    isExpanded,
    onToggleExpand,
    activeTaskCount,
    tasksCount,
    stats,
    activeTab,
    filterType,
    onFilterChange,
    isPolling,
    onPoll,
    onClearClick,
    isClearing
}: TaskQueueHeaderProps) {
    return (
        <div
            className={cn(
                "flex items-center gap-2 cursor-pointer hover:bg-muted/30 transition-colors",
                isExpanded ? "px-3 py-2" : "px-3 py-1.5"
            )}
            onClick={onToggleExpand}
        >
            <div className="flex items-center gap-2 min-w-0 shrink-0">
                <div className="relative">
                    <Video className="h-3.5 w-3.5 text-primary/80" />
                    {activeTaskCount > 0 && (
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
                {activeTaskCount > 0 && (
                    <Badge variant="secondary" className="h-4 px-1.5 text-[9px] bg-blue-500/10 text-blue-600 hover:bg-blue-500/20">
                        运行中 {activeTaskCount}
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
                                    onClick={() => onFilterChange(type)}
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
                                运行中 ({activeTaskCount})
                            </TabsTrigger>
                            <TabsTrigger value="history" className="text-[10px] h-5 px-2 data-[state=active]:bg-background data-[state=active]:shadow-sm">
                                历史
                            </TabsTrigger>
                        </TabsList>
                    </div>
                )}
                {isExpanded && tasksCount > 0 && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-muted-foreground hover:text-destructive"
                        onClick={(e) => {
                            e.stopPropagation();
                            onClearClick();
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
                        onPoll();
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
    );
}
