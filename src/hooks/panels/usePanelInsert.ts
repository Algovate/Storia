import { useState, useCallback } from "react";

interface InsertPanelOptions {
    position: "before" | "after";
    count?: number;
}

interface UsePanelInsertProps {
    episodeId: string;
    refreshEpisode: () => Promise<void>;
    toast: { success: (msg: string) => void; error: (msg: string) => void };
}

export function usePanelInsert({
    episodeId,
    refreshEpisode,
    toast,
}: UsePanelInsertProps) {
    const [insertingPanelId, setInsertingPanelId] = useState<string | null>(null);

    const insertPanel = useCallback(
        async (panelId: string, options: InsertPanelOptions = { position: "after", count: 1 }) => {
            setInsertingPanelId(panelId);
            try {
                const res = await fetch(`/api/episodes/${episodeId}/panels/insert`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        anchorPanelId: panelId,
                        position: options.position,
                        count: options.count || 1,
                    }),
                });

                if (!res.ok) {
                    const errorData = await res.json().catch(() => ({}));
                    throw new Error(errorData.error || errorData.message || "插入失败");
                }

                const data = await res.json();
                toast.success(`成功插入 ${data.newPanels?.length || 1} 个分镜`);

                // Refresh episode data to get updated panels
                await refreshEpisode();

                return data;
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "插入失败";
                toast.error(`插入分镜失败：${errorMessage}`);
                throw error;
            } finally {
                setInsertingPanelId(null);
            }
        },
        [episodeId, refreshEpisode, toast]
    );

    return {
        insertPanel,
        insertingPanelId,
    };
}
