import { useCallback, useEffect, useMemo, useState } from "react";
import type { Panel } from "@/types/episode";

interface UsePanelsUIStateOptions {
    panels: Panel[];
    defaultViewMode?: "focus" | "list" | "card";
    initialSelectedPanelId?: string | null;
}

export function usePanelsUIState({
    panels,
    defaultViewMode = "card",
    initialSelectedPanelId = null,
}: UsePanelsUIStateOptions) {
    const [viewMode, setViewMode] = useState<"focus" | "list" | "card">(defaultViewMode);
    const [selectedPanelId, setSelectedPanelId] = useState<string | null>(initialSelectedPanelId);
    const [isDetailPanelOpen, setIsDetailPanelOpen] = useState(true);

    const selectedPanelIndex = useMemo(() => {
        if (!selectedPanelId) return 0;
        const index = panels.findIndex((panel) => panel.id === selectedPanelId);
        return index >= 0 ? index : 0;
    }, [panels, selectedPanelId]);

    const selectedPanel = panels[selectedPanelIndex];

    const setSelectedPanelIndex = useCallback((index: number) => {
        const panel = panels[index];
        setSelectedPanelId(panel?.id ?? null);
    }, [panels]);

    useEffect(() => {
        if (!selectedPanelId && panels.length > 0) {
            setSelectedPanelId(panels[0]?.id ?? null);
        }
    }, [panels, selectedPanelId]);

    return {
        viewMode,
        setViewMode,
        selectedPanelId,
        setSelectedPanelId,
        selectedPanelIndex,
        setSelectedPanelIndex,
        selectedPanel,
        isDetailPanelOpen,
        setIsDetailPanelOpen,
    };
}
