import { useState, useCallback, useRef, useEffect } from "react";
import type { Panel } from "@/types/episode";

interface UsePanelEditorProps {
    episodeId: string;
    panels: Panel[];
    setPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    originalPanels: Panel[];
    setOriginalPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    selectedPanel: Panel | undefined;
    selectedPanelIndex: number;
    setSelectedPanelIndex: React.Dispatch<React.SetStateAction<number>>;
    setEpisode: React.Dispatch<React.SetStateAction<unknown>>;
    toast: { success: (msg: string) => void; error: (msg: string) => void };
}

export function usePanelEditor({
    episodeId,
    panels,
    setPanels,
    originalPanels,
    setOriginalPanels,
    selectedPanel,
    selectedPanelIndex,
    setSelectedPanelIndex,
    setEpisode,
    toast,
}: UsePanelEditorProps) {
    const [savingPanel, setSavingPanel] = useState<string | null>(null);
    const [deletingPanel, setDeletingPanel] = useState<string | null>(null);

    // Use ref for toast to avoid callback recreation
    const toastRef = useRef(toast);
    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    // Check for unsaved changes
    const hasUnsavedChanges = useCallback((panelId: string) => {
        const panel = panels.find((p) => p.id === panelId);
        const original = originalPanels.find((p) => p.id === panelId);
        if (!panel || !original) return false;
        return (
            panel.action !== original.action ||
            panel.evidenceRefs !== original.evidenceRefs ||
            panel.evidenceNote !== original.evidenceNote ||
            panel.shotReason !== original.shotReason ||
            panel.charactersOnScreen !== original.charactersOnScreen ||
            panel.characterConstraints !== original.characterConstraints ||
            panel.promptConstraints !== original.promptConstraints ||
            panel.emotion !== original.emotion ||
            panel.cameraType !== original.cameraType ||
            panel.dialogue !== original.dialogue
        );
    }, [panels, originalPanels]);

    // Handle panel field change
    const handlePanelChange = useCallback((field: string, value: string, targetPanelId?: string) => {
        const idToUpdate = targetPanelId || selectedPanel?.id;
        if (!idToUpdate) return;

        setPanels((prev) => prev.map((p) => (p.id === idToUpdate ? { ...p, [field]: value } : p)));
    }, [selectedPanel, setPanels]);

    // Save panel
    const handleSavePanel = useCallback(async (manual = false) => {
        if (!selectedPanel) return;
        setSavingPanel(selectedPanel.id);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/panels/${selectedPanel.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: selectedPanel.action,
                    evidenceRefs: selectedPanel.evidenceRefs,
                    evidenceNote: selectedPanel.evidenceNote,
                    shotReason: selectedPanel.shotReason,
                    charactersOnScreen: selectedPanel.charactersOnScreen,
                    characterConstraints: selectedPanel.characterConstraints,
                    promptConstraints: selectedPanel.promptConstraints,
                    emotion: selectedPanel.emotion,
                    cameraType: selectedPanel.cameraType,
                    dialogue: selectedPanel.dialogue,
                }),
            });
            if (!res.ok) throw new Error("保存失败");
            setOriginalPanels((prev) => prev.map((p) => (p.id === selectedPanel.id ? { ...selectedPanel } : p)));

            if (manual) {
                toastRef.current.success("分镜已保存");
            }
        } catch {
            toastRef.current.error("保存分镜失败");
        } finally {
            setSavingPanel(null);
        }
    }, [selectedPanel, episodeId, setOriginalPanels]);

    // Auto-save effect
    useEffect(() => {
        if (!selectedPanel) return;

        const isDirty = hasUnsavedChanges(selectedPanel.id);
        if (!isDirty) return;

        const timer = setTimeout(() => {
            handleSavePanel();
        }, 1000); // 1 second debounce

        return () => clearTimeout(timer);
    }, [selectedPanel, hasUnsavedChanges, handleSavePanel]);

    // Delete panel
    const handleDeletePanel = useCallback(async () => {
        if (!selectedPanel) return;
        setDeletingPanel(selectedPanel.id);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/panels/${selectedPanel.id}`, {
                method: "DELETE",
            });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || errorData.message || "删除失败");
            }
            toastRef.current.success("分镜已删除");

            // Refresh episode data
            const episodeRes = await fetch(`/api/episodes/${episodeId}`);
            if (episodeRes.ok) {
                const episodeData = await episodeRes.json();
                setEpisode(episodeData);
                const updatedPanels = episodeData.panels || [];
                setPanels(updatedPanels);
                setOriginalPanels(JSON.parse(JSON.stringify(updatedPanels)));

                // Adjust selected index if needed
                if (selectedPanelIndex >= updatedPanels.length) {
                    setSelectedPanelIndex(Math.max(0, updatedPanels.length - 1));
                }
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "删除失败";
            toastRef.current.error(`删除分镜失败: ${errorMessage}`);
        } finally {
            setDeletingPanel(null);
        }
    }, [selectedPanel, episodeId, selectedPanelIndex, setPanels, setOriginalPanels, setEpisode, setSelectedPanelIndex]);

    // Reorder panels
    const handleReorderPanels = useCallback(async (newOrder: Panel[]) => {
        try {
            const panelOrders = newOrder.map((panel, index) => ({
                panelId: panel.id,
                order: index,
            }));

            const res = await fetch(`/api/episodes/${episodeId}/panels/reorder`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelOrders }),
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || errorData.message || "重新排序失败");
            }

            // Update local state
            setPanels(newOrder);
            setOriginalPanels(JSON.parse(JSON.stringify(newOrder)));

            // Adjust selected index if needed
            const selectedPanelId = selectedPanel?.id;
            if (selectedPanelId) {
                const newIndex = newOrder.findIndex((p) => p.id === selectedPanelId);
                if (newIndex >= 0) {
                    setSelectedPanelIndex(newIndex);
                }
            }

            toastRef.current.success("分镜顺序已更新");
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "重新排序失败";
            toastRef.current.error(`重新排序失败: ${errorMessage}`);
            // Refresh to get correct order
            const episodeRes = await fetch(`/api/episodes/${episodeId}`);
            if (episodeRes.ok) {
                const episodeData = await episodeRes.json();
                setPanels(episodeData.panels || []);
            }
        }
    }, [episodeId, selectedPanel?.id, setPanels, setOriginalPanels, setSelectedPanelIndex]);

    // Insert new panel from image (typically using previous panel's end frame as new panel's start frame)
    const handleInsertPanelFromImage = useCallback(async (imageUrl: string, targetOrder: number, sourcePanelId?: string) => {
        try {
            // Find current scene ID from neighboring panels
            const prevPanel = panels.find(p => p.order === targetOrder - 1);
            const nextPanel = panels.find(p => p.order === targetOrder);
            const sceneId = prevPanel?.sceneId || nextPanel?.sceneId;

            const res = await fetch(`/api/episodes/${episodeId}/panels`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    sceneId,
                    order: targetOrder,
                    imageUrl,
                    action: "Continued Shot",
                    sourcePanelId, // Copy attributes from source panel
                }),
            });

            if (!res.ok) throw new Error("创建新分镜失败");

            const newPanel = await res.json();
            toastRef.current.success("已创建新分镜");

            // Refresh all panels to get correct orders
            const episodeRes = await fetch(`/api/episodes/${episodeId}`);
            if (episodeRes.ok) {
                const episodeData = await episodeRes.json();
                setPanels(episodeData.panels || []);
                setOriginalPanels(JSON.parse(JSON.stringify(episodeData.panels || [])));

                // Select the new panel
                const newIndex = (episodeData.panels || []).findIndex((p: Panel) => p.id === newPanel.id);
                if (newIndex >= 0) setSelectedPanelIndex(newIndex);
            }

        } catch (error) {
            console.error("Insert panel error:", error);
            toastRef.current.error("创建新分镜失败");
        }
    }, [episodeId, panels, setPanels, setOriginalPanels, setSelectedPanelIndex]);


    return {
        // State
        savingPanel,
        deletingPanel,

        // Handlers
        hasUnsavedChanges,
        handlePanelChange,
        handleSavePanel,
        handleDeletePanel,
        handleReorderPanels,
        handleInsertPanelFromImage,
    };
}
