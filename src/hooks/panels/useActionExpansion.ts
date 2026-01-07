import { useState } from "react";
import { useToast } from "@/components/ui";

interface UseActionExpansionProps {
    episodeId: string;
    panelId: string;
    onSuccess?: (newAction: string) => void;
}

export function useActionExpansion({ episodeId, panelId, onSuccess }: UseActionExpansionProps) {
    const [isExpanding, setIsExpanding] = useState(false);
    const { success, error: errorToast } = useToast();

    const expandAction = async () => {
        if (isExpanding) return;

        setIsExpanding(true);
        try {
            const response = await fetch(`/api/episodes/${episodeId}/panels/${panelId}/expand-action`, {
                method: "POST",
            });

            if (!response.ok) {
                const errorData = await response.json();
                // apiUtils returns { error: string }, but generic error handlers might return { message: string }
                // We check both to be safe
                const serverErrorMessage = errorData.error || errorData.message;
                throw new Error(serverErrorMessage || "Failed to expand action");
            }

            const data = await response.json();
            if (data.action) {
                onSuccess?.(data.action);
                success("扩写成功：已生成更详细的动作描述");
            }
        } catch (error) {
            console.error("Action expansion failed:", error);
            let errorMessage = "扩写失败，请稍后重试";

            if (error instanceof Error) {
                // Handle specific error cases if needed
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
