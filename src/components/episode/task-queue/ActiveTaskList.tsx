import { CheckCircle } from "lucide-react";
import type { AsyncTask } from "@/types/task";
import { TaskItem } from "./TaskItem";
import { useToast } from "@/components/ui/Toast";

interface ActiveTaskListProps {
    tasks: AsyncTask[];
    onTaskClick?: (task: AsyncTask) => void;
}

export function ActiveTaskList({ tasks, onTaskClick }: ActiveTaskListProps) {
    // Debug: Log active tasks to console to investigate empty list issue
    console.log("[ActiveTaskList] Rendering with tasks:", tasks.length, tasks);

    const { success, error } = useToast();

    const handleCancel = async (taskId: string) => {
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;

        try {
            const res = await fetch(`/api/episodes/${task.episodeId}/tasks/${taskId}/cancel`, {
                method: "POST"
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "取消失败");
            }

            success("任务取消中...");
        } catch (e) {
            console.error(e);
            error(e instanceof Error ? e.message : "取消失败");
        }
    };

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
        <div className="max-h-[420px] overflow-y-auto">
            {tasks.map(task => (
                <TaskItem
                    key={task.id}
                    task={task}
                    onCancel={handleCancel}
                    onClick={onTaskClick ? () => onTaskClick(task) : undefined}
                />
            ))}
        </div>
    );
}
