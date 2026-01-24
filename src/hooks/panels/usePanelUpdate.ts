import { useCallback } from "react";
import type { Panel } from "@/types/episode";

interface UsePanelUpdateOptions {
    episodeId: string;
    selectedPanel: Panel | null;
    setPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    setOriginalPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
}

interface UsePanelUpdateReturn {
    updatePanelInState: (panelId: string, updates: Partial<Panel>) => void;
    updatePanelViaAPI: (updates: Partial<Panel>) => Promise<void>;
    refreshPanel: (updatedPanel: Panel) => void;
}

/**
 * Custom hook for managing panel updates
 * Provides methods for updating panels in local state and via API
 */
export function usePanelUpdate({
    episodeId,
    selectedPanel,
    setPanels,
    setOriginalPanels,
}: UsePanelUpdateOptions): UsePanelUpdateReturn {
    
    // Update panel in local state only
    const updatePanelInState = useCallback((panelId: string, updates: Partial<Panel>) => {
        setPanels(prev => prev.map(p => p.id === panelId ? { ...p, ...updates } : p));
        setOriginalPanels(prev => prev.map(p => p.id === panelId ? { ...p, ...updates } : p));
    }, [setPanels, setOriginalPanels]);

    // Update panel via API (for partial updates like model selection)
    const updatePanelViaAPI = useCallback(async (updates: Partial<Panel>) => {
        if (!selectedPanel) {
            throw new Error('No panel selected');
        }
        
        const response = await fetch(`/api/episodes/${episodeId}/panels/${selectedPanel.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updates),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || 'Failed to update panel');
        }

        // Update local state
        updatePanelInState(selectedPanel.id, updates);
        
        return await response.json();
    }, [episodeId, selectedPanel, updatePanelInState]);

    // Refresh panel with complete panel data (for generation history selection)
    const refreshPanel = useCallback((updatedPanel: Panel) => {
        setPanels(prev => prev.map(p => p.id === updatedPanel.id ? updatedPanel : p));
        setOriginalPanels(prev => prev.map(p => p.id === updatedPanel.id ? updatedPanel : p));
    }, [setPanels, setOriginalPanels]);

    return {
        updatePanelInState,
        updatePanelViaAPI,
        refreshPanel,
    };
}
