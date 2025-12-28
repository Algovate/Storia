import { CheckCircle } from "lucide-react";
import type { AsyncTask } from "@/types/task";
import { TaskItem } from "./TaskItem";

interface ActiveTaskListProps {
    tasks: AsyncTask[];
}

export function ActiveTaskList({ tasks }: ActiveTaskListProps) {
    if (tasks.length === 0) {
        return (
            <div className="py-8 text-center text-muted-foreground">
                <div className="bg-muted/30 w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-2">
                    <CheckCircle className="h-5 w-5 text-muted-foreground/40" />
                </div>
                <p className="text-xs font-medium">暂无进行中的任务</p>
                <p className="text-[10px] text-muted-foreground/60 mt-0.5">新的生成任务将只出现在这里</p>
            </div>
        );
    }

    return (
        <div className="max-h-[300px] overflow-y-auto">
            {tasks.map(task => (
                <TaskItem key={task.id} task={task} />
            ))}
        </div>
    );
}
