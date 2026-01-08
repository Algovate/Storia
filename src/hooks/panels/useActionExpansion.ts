import { useState } from "react";
import { useToast } from "@/components/ui";
import { useAsyncTaskWaiter } from "@/hooks/useAsyncTaskWaiter";

interface UseActionExpansionProps {
    episodeId: string;
    panelId: string;
    onSuccess?: (newAction: string) => void;
}

export function useActionExpansion({ episodeId, panelId, onSuccess }: UseActionExpansionProps) {
    const [isExpanding, setIsExpanding] = useState(false);
    const { success, error: errorToast } = useToast();

    // Set up the waiter for async tasks
    // We want to extract the action from the metadata when the task succeeds
    const { waitForTask } = useAsyncTaskWaiter<string>({
        episodeId,
        resolveResult: (payload) => {
            if (payload.metadata) {
                try {
                    const meta = typeof payload.metadata === 'string'
                        ? JSON.parse(payload.metadata)
                        : payload.metadata;
                    return meta.action || "";
                } catch (e) {
                    console.error("Failed to parse task metadata", e);
                    return "";
                }
            }
            return "";
        }
    });

    const expandAction = async () => {
        if (isExpanding) return;

        setIsExpanding(true);
        try {
            // 1. Submit the task
            const response = await fetch(`/api/episodes/${episodeId}/panels/${panelId}/expand-action`, {
                method: "POST",
            });

            if (!response.ok) {
                const errorData = await response.json();
                const serverErrorMessage = errorData.error || errorData.message;
                throw new Error(serverErrorMessage || "Failed to submit expansion task");
            }

            const data = await response.json();
            const taskId = data.taskId;

            if (!taskId) {
                throw new Error("No task ID returned from server");
            }

            // 2. Wait for completion via WebSocket
            const newAction = await waitForTask(taskId);

            if (newAction) {
                onSuccess?.(newAction);
                success("扩写成功：已生成更详细的动作描述");
            } else {
                // Should technically already be rejected by waitForTask if failed, but if empty result:
                throw new Error("Expanded action result was empty");
            }

        } catch (error) {
            console.error("Action expansion failed:", error);
            let errorMessage = "扩写失败，请稍后重试";

            if (error instanceof Error) {
                if (error.message.includes("429")) {
                    errorMessage = "请求过于频繁，请稍后重试";
                } else if (error.message.includes("500")) {
                    errorMessage = "服务器内部错误，请联系管理员";
                } else {
                    errorMessage = `扩写失败: ${error.message}`;
                }
            }

            errorToast(errorMessage);
        } finally {
            setIsExpanding(false);
        }
    };

    return {
        expandAction,
        isExpanding,
    };
}
