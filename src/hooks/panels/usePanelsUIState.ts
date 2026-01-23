import { useCallback, useEffect, useMemo, useState } from "react";
import type { Panel } from "@/types/episode";

interface UsePanelsUIStateOptions {
    panels: Panel[];
    defaultViewMode?: "focus" | "list" | "card";
    initialSelectedPanelId?: string | null;
}

/**
 * Hook to manage UI state for panels page (view mode, selection, detail panel).
 * 
 * Features:
 * - View mode state management
 * - Panel selection state (by ID and index)
 * - Auto-select first panel when panels load and none is selected
 * - Synchronized selectedPanelId and selectedPanelIndex
 */
export function usePanelsUIState({
    panels,
    defaultViewMode = "card",
    initialSelectedPanelId = null,
}: UsePanelsUIStateOptions) {
    const [viewMode, setViewMode] = useState<"focus" | "list" | "card">(defaultViewMode);
    const [selectedPanelId, setSelectedPanelId] = useState<string | null>(initialSelectedPanelId);
    const [isDetailPanelOpen, setIsDetailPanelOpen] = useState(true);

    // Compute selected panel index from selectedPanelId
    const selectedPanelIndex = useMemo(() => {
        if (!selectedPanelId) return 0;
        const index = panels.findIndex((panel) => panel.id === selectedPanelId);
        return index >= 0 ? index : 0;
    }, [panels, selectedPanelId]);

    // Get the selected panel object
    const selectedPanel = panels[selectedPanelIndex];

    // Set selected panel by index (updates selectedPanelId)
    const setSelectedPanelIndex = useCallback((index: number) => {
        const panel = panels[index];
        setSelectedPanelId(panel?.id ?? null);
    }, [panels]);

    // Auto-select first panel when panels load and none is selected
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
