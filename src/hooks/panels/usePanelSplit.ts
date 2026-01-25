import { useState, useCallback } from "react";

export interface SplitPanelOptions {
    firstPanelAction: string;
    secondPanelAction: string;
    firstPanelStartFrameDescription?: string | null;
    secondPanelStartFrameDescription?: string | null;
}

interface UsePanelSplitProps {
    episodeId: string;
    refreshEpisode: () => Promise<void>;
    toast: { success: (msg: string) => void; error: (msg: string) => void };
    setSelectedPanelId?: (panelId: string | null) => void;
}

export function usePanelSplit({
    episodeId,
    refreshEpisode,
    toast,
    setSelectedPanelId,
}: UsePanelSplitProps) {
    const [isSplitting, setIsSplitting] = useState(false);

    const splitPanel = useCallback(
        async (panelId: string, options: SplitPanelOptions) => {
            setIsSplitting(true);
            try {
                const res = await fetch(`/api/episodes/${episodeId}/panels/${panelId}/split`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(options),
                });

                if (!res.ok) {
                    const errorData = await res.json().catch(() => ({}));
                    throw new Error(errorData.error || errorData.message || "拆分失败");
                }

                const data = await res.json();
                toast.success("分镜拆分成功");

                // Refresh episode data to get updated panels
                await refreshEpisode();

                // Select the first panel after split
                if (setSelectedPanelId && data.firstPanel?.id) {
                    setSelectedPanelId(data.firstPanel.id);
                }

                return data;
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "拆分失败";
                toast.error(`拆分分镜失败：${errorMessage}`);
                throw error;
            } finally {
                setIsSplitting(false);
            }
        },
        [episodeId, refreshEpisode, toast, setSelectedPanelId]
    );

    return {
        splitPanel,
        isSplitting,
    };
}
