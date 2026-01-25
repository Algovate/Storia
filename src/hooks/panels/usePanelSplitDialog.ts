import { useState, useCallback } from "react";
import type { Panel } from "@/types/episode";
import { usePanelSplit, type SplitPanelOptions } from "./usePanelSplit";

interface UsePanelSplitDialogProps {
    episodeId: string;
    panels: Panel[];
    setPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    refreshEpisode: () => Promise<void>;
    toast: { success: (msg: string) => void; error: (msg: string) => void };
    setSelectedPanelId?: (panelId: string | null) => void;
}

/**
 * Hook to manage panel split dialog state and operations
 * Provides a unified interface for opening/closing the split dialog
 * and handling the split operation
 */
export function usePanelSplitDialog({
    episodeId,
    panels,
    setPanels,
    refreshEpisode,
    toast,
    setSelectedPanelId,
}: UsePanelSplitDialogProps) {
    const [splitDialogPanel, setSplitDialogPanel] = useState<Panel | null>(null);
    const isOpen = splitDialogPanel !== null;

    const { splitPanel, isSplitting } = usePanelSplit({
        episodeId,
        refreshEpisode,
        toast,
        setSelectedPanelId,
    });

    const openSplitDialog = useCallback((panel: Panel) => {
        setSplitDialogPanel(panel);
    }, []);

    const closeSplitDialog = useCallback(() => {
        setSplitDialogPanel(null);
    }, []);

    const handleSplit = useCallback(
        async (options: SplitPanelOptions) => {
            if (!splitDialogPanel) return;

            try {
                await splitPanel(splitDialogPanel.id, options);
                closeSplitDialog();
            } catch {
                // Error already handled in usePanelSplit
            }
        },
        [splitDialogPanel, splitPanel, closeSplitDialog]
    );

    return {
        splitDialogPanel,
        isOpen,
        isSplitting,
        openSplitDialog,
        closeSplitDialog,
        handleSplit,
    };
}
