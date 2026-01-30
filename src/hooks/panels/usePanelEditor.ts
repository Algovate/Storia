import { useState, useCallback, useRef, useEffect } from "react";
import type { Episode, Panel } from "@/types/episode";
import { serializePanelForSave } from "@/lib/panels/utils";

type SetEpisode = React.Dispatch<React.SetStateAction<Episode | null>>;

type SetSelectedPanel = (panelId: string | null) => void;

interface UsePanelEditorProps {
    episodeId: string;
    panels: Panel[];
    setPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    originalPanels: Panel[];
    setOriginalPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    selectedPanel: Panel | undefined;
    selectedPanelId: string | null;
    setSelectedPanelId: SetSelectedPanel;
    setEpisode: SetEpisode;
    toast: { success: (msg: string) => void; error: (msg: string) => void };
}

export function usePanelEditor({
    episodeId,
    panels,
    setPanels,
    originalPanels,
    setOriginalPanels,
    selectedPanel,
    selectedPanelId,
    setSelectedPanelId,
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
            panel.cameraAngle !== original.cameraAngle ||
            panel.fxConfig !== original.fxConfig ||
            panel.dialogue !== original.dialogue ||
            panel.soundDesignSpec !== original.soundDesignSpec ||
            panel.startFrameDescription !== original.startFrameDescription ||
            panel.timeOfDay !== original.timeOfDay ||
            panel.focalLength !== original.focalLength ||
            panel.depthOfField !== original.depthOfField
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
                body: JSON.stringify(serializePanelForSave(selectedPanel)),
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
    const handleDeletePanel = useCallback(async (targetPanel?: Panel, skipConfirmation?: boolean) => {
        const panelToDelete = targetPanel || selectedPanel;
        if (!panelToDelete) return;

        if (!skipConfirmation && !confirm("确定要删除这个分镜吗？此操作无法撤销。")) {
            return;
        }

        setDeletingPanel(panelToDelete.id);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/panels/${panelToDelete.id}`, {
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
                if (updatedPanels.length === 0) {
                    setSelectedPanelId(null);
                } else if (selectedPanelId) {
                    // Check if the deleted panel was the selected one, or if selection is invalid
                    const stillExists = updatedPanels.some((panel: Panel) => panel.id === selectedPanelId);
                    if (!stillExists) {
                        const fallbackIndex = Math.max(0, updatedPanels.length - 1);
                        setSelectedPanelId(updatedPanels[fallbackIndex]?.id ?? null);
                    }
                }
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "删除失败";
            toastRef.current.error(`删除分镜失败：${errorMessage}`);
        } finally {
            setDeletingPanel(null);
        }
    }, [selectedPanel, episodeId, selectedPanelId, setPanels, setOriginalPanels, setEpisode, setSelectedPanelId]);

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

            // Update local state with correct order indices
            const updatedPanels = newOrder.map((p, i) => ({ ...p, order: i }));
            setPanels(updatedPanels);
            setOriginalPanels(JSON.parse(JSON.stringify(updatedPanels)));

            // Adjust selected index if needed
            const selectedId = selectedPanel?.id;
            if (selectedId) {
                const stillExists = newOrder.some((panel) => panel.id === selectedId);
                if (!stillExists) {
                    setSelectedPanelId(newOrder[0]?.id ?? null);
                }
            }

            toastRef.current.success("分镜顺序已更新");
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "重新排序失败";
            toastRef.current.error(`重新排序失败：${errorMessage}`);
            // Refresh to get correct order
            const episodeRes = await fetch(`/api/episodes/${episodeId}`);
            if (episodeRes.ok) {
                const episodeData = await episodeRes.json();
                setPanels(episodeData.panels || []);
            }
        }
    }, [episodeId, selectedPanel?.id, setPanels, setOriginalPanels, setSelectedPanelId]);

    // Create panel
    const handleCreatePanel = useCallback(async (action: string, order: number, sceneId: string) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}/panels`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: action,
                    order: order,
                    sceneId: sceneId,
                }),
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || errorData.message || "创建分镜失败");
            }

            const data = await res.json();
            toastRef.current.success(`已插入新分镜 #${data.order}`);

            // Refresh episode data
            const episodeRes = await fetch(`/api/episodes/${episodeId}`);
            if (episodeRes.ok) {
                const episodeData = await episodeRes.json();
                setEpisode(episodeData);
                setPanels(episodeData.panels || []);
                setOriginalPanels(JSON.parse(JSON.stringify(episodeData.panels || [])));
            }

            return data;
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "创建失败";
            toastRef.current.error(`添加失败: ${errorMessage}`);
            throw error;
        }
    }, [episodeId, setEpisode, setPanels, setOriginalPanels]);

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
        handleCreatePanel,
    };
}
