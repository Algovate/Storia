import { useState, useMemo } from "react";
import { Filter } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AsyncTask } from "@/types/task";
import { TaskItem } from "./TaskItem";
import { typeConfig } from "@/config/task";

interface HistoryTaskListProps {
    tasks: AsyncTask[]; // Expects all tasks or just completed/failed ones? 
    // To be safe, let's say we pass *all* tasks and filter here, 
    // OR pass pre-filtered tasks. 
    // Let's pass pre-filtered (SUCCEEDED/FAILED) tasks to keep it simple.
}

export function HistoryTaskList({ tasks }: HistoryTaskListProps) {
    const [filterType, setFilterType] = useState<string>("ALL");

    const filteredTasks = useMemo(() => {
        if (filterType === "ALL") return tasks;
        return tasks.filter(t => t.type === filterType);
    }, [tasks, filterType]);

    return (
        <>
            {/* Filter Bar */}
            <div className="px-3 py-2 flex items-center gap-1.5 overflow-x-auto border-b hide-scrollbar">
                <Filter className="h-3 w-3 text-muted-foreground/60 mr-1 shrink-0" />
                {["ALL", ...Object.keys(typeConfig)].map(type => {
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
                {filteredTasks.length === 0 ? (
                    <div className="py-8 text-center text-muted-foreground">
                        <p className="text-xs">暂无{filterType !== 'ALL' ? '相关' : ''}记录</p>
                    </div>
                ) : (
                    <>
                        {filteredTasks.slice(0, 20).map(task => (
                            <TaskItem key={task.id} task={task} />
                        ))}
                        {filteredTasks.length > 20 && (
                            <div className="py-2 text-center border-t border-dashed">
                                <span className="text-[10px] text-muted-foreground/60">
                                    仅显示最近 20 条记录
                                </span>
                            </div>
                        )}
                    </>
                )}
            </div>
        </>
    );
}
