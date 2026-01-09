import { useMemo } from "react";
import type { AsyncTask } from "@/types/task";
import { TaskItem } from "./TaskItem";

interface HistoryTaskListProps {
    tasks: AsyncTask[]; // Expects all tasks or just completed/failed ones? 
    // To be safe, let's say we pass *all* tasks and filter here, 
    // OR pass pre-filtered tasks. 
    // Let's pass pre-filtered (SUCCEEDED/FAILED) tasks to keep it simple.
    filterType: string;
    onTaskClick?: (task: AsyncTask) => void;
}

export function HistoryTaskList({ tasks, filterType, onTaskClick }: HistoryTaskListProps) {
    const filteredTasks = useMemo(() => {
        if (filterType === "ALL") return tasks;
        return tasks.filter(t => t.type === filterType);
    }, [tasks, filterType]);

    return (
        <>
            {/* List */}
            <div className="max-h-[420px] overflow-y-auto min-h-[180px]">
                {filteredTasks.length === 0 ? (
                    <div className="py-8 text-center text-muted-foreground">
                        <p className="text-xs">暂无{filterType !== 'ALL' ? '相关' : ''}记录</p>
                    </div>
                ) : (
                    <>
                        {filteredTasks.slice(0, 20).map(task => (
                            <TaskItem
                                key={task.id}
                                task={task}
                                onClick={onTaskClick ? () => onTaskClick(task) : undefined}
                            />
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
