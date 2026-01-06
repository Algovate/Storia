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
                throw new Error(errorData.message || "Failed to expand action");
            }

            const data = await response.json();
            if (data.action) {
                onSuccess?.(data.action);
                success("扩写成功：已生成更详细的动作描述");
            }
        } catch (error) {
            console.error("Action expansion failed:", error);
            errorToast(`扩写失败: ${error instanceof Error ? error.message : "未知错误"}`);
        } finally {
            setIsExpanding(false);
        }
    };

    return {
        expandAction,
        isExpanding,
    };
}
