import { useState } from "react";
import { useToast } from "@/components/ui";

interface UseTaskClearProps {
    episodeId: string;
    onSuccess?: () => void;
}

export function useTaskClear({ episodeId, onSuccess }: UseTaskClearProps) {
    const [isClearing, setIsClearing] = useState(false);
    const [showClearDialog, setShowClearDialog] = useState(false);
    const toast = useToast();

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

            if (onSuccess) {
                onSuccess();
            }
        } catch (err) {
            console.error("Failed to clear tasks:", err);
            toast.error(err instanceof Error ? err.message : "清空任务时出现错误");
        } finally {
            setIsClearing(false);
        }
    };

    return {
        isClearing,
        showClearDialog,
        setShowClearDialog,
        handleClearTasks
    };
}
