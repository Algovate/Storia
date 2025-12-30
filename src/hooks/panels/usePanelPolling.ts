import { useEffect, useRef, useCallback } from "react";
import type { Panel, Project } from "@/types/project";
import { useSocket } from "@/hooks/useSocket";
import type { PanelUpdatePayload, BatchProgressPayload } from "@/types/socket";

interface UsePanelPollingProps {
    projectId: string;
    panels: Panel[];
    setPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    setProject: React.Dispatch<React.SetStateAction<Project | null>>;
    setOriginalPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    isGenerating: boolean;
    setIsGenerating: React.Dispatch<React.SetStateAction<boolean>>;
    setCurrentGeneratingPanelOrder: React.Dispatch<React.SetStateAction<number | null>>;
    setBatchProgress: React.Dispatch<React.SetStateAction<{
        current: number;
        total: number;
        type: string;
        currentPanelOrder: number;
    }>>;
    toast: {
        success: (msg: string) => void;
        error: (msg: string) => void;
        info: (msg: string) => void;
        warning: (msg: string) => void;
    };
}

export function usePanelPolling({
    projectId,
    panels,
    setPanels,
    setProject,
    setOriginalPanels,
    isGenerating,
    setIsGenerating,
    setCurrentGeneratingPanelOrder,
    setBatchProgress,
    toast,
}: UsePanelPollingProps) {
    const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const panelsRef = useRef(panels);
    const toastRef = useRef(toast);

    // Keep refs updated
    useEffect(() => {
        panelsRef.current = panels;
    }, [panels]);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    /**
     * Check if generation is complete based on panel statuses
     * Returns true if generation should stop
     */
    const checkCompletion = useCallback((currentPanels: Panel[]) => {
        // Find if any panel is still processing
        const generatingPanel = currentPanels.find(p =>
            p.status === "GENERATING" || p.status === "CHECKING" || p.status === "PENDING"
        );

        if (generatingPanel) {
            // Still generating, update current panel order
            setCurrentGeneratingPanelOrder(generatingPanel.order);
            return false;
        }

        // All done
        setIsGenerating(false);
        setCurrentGeneratingPanelOrder(null);
        toastRef.current.success("生成任务结束");
        return true;

    }, [setIsGenerating, setCurrentGeneratingPanelOrder]);

    /**
     * WebSocket Handlers
     */
    const handlePanelUpdate = useCallback((payload: PanelUpdatePayload) => {
        setPanels(prev => {
            const newPanels = prev.map(panel =>
                panel.id === payload.panelId
                    ? {
                        ...panel,
                        status: payload.status as Panel["status"],
                        imageUrl: payload.imageUrl ?? panel.imageUrl,
                        audioUrl: payload.audioUrl ?? panel.audioUrl,
                        videoUrl: payload.videoUrl ?? panel.videoUrl,
                        errorMessage: payload.errorMessage ?? panel.errorMessage,
                        // Update order if provided, though usually static
                        order: payload.order ?? panel.order,
                    }
                    : panel
            );

            // Calculate completion status from the *computed* new state
            const stillGenerating = newPanels.some(p =>
                p.status === "GENERATING" || p.status === "CHECKING" || p.status === "PENDING"
            );

            if (!stillGenerating && isGenerating) {
                // Schedule the state update to avoid conflicts during render
                setTimeout(() => {
                    setIsGenerating(false);
                    setCurrentGeneratingPanelOrder(null);
                    toastRef.current.success("生成任务结束");
                }, 0);
            }

            return newPanels;
        });
    }, [isGenerating, setPanels, setIsGenerating, setCurrentGeneratingPanelOrder]);

    const handleBatchProgress = useCallback((payload: BatchProgressPayload) => {
        setBatchProgress({
            current: payload.current,
            total: payload.total,
            type: payload.type,
            currentPanelOrder: payload.currentPanelOrder || 0,
        });
        if (payload.currentPanelOrder) {
            setCurrentGeneratingPanelOrder(payload.currentPanelOrder);
        }
    }, [setBatchProgress, setCurrentGeneratingPanelOrder]);

    /**
     * WebSocket Connection
     */
    const { isConnected: isSocketConnected } = useSocket({
        projectId,
        onPanelUpdate: handlePanelUpdate,
        onBatchProgress: handleBatchProgress,
        enabled: true,
    });

    /**
     * Polling Function logic
     */
    const pollProject = useCallback(async () => {
        try {
            const response = await fetch(`/api/projects/${projectId}?timestamp=${Date.now()}`);
            if (!response.ok) return;

            const data = await response.json();
            const newPanels: Panel[] = data.panels || [];

            // Update all standard states
            setPanels(newPanels);
            setProject(data);
            setOriginalPanels(JSON.parse(JSON.stringify(newPanels)));

            // Infer progress for batch operations since http polling doesn't give us the separate progress event
            const total = newPanels.length;
            const completed = newPanels.filter(p => !["GENERATING", "CHECKING", "PENDING"].includes(p.status)).length;

            // Find the active one for order tracking
            const activePanel = newPanels.find(p => ["GENERATING", "CHECKING"].includes(p.status));

            if (isGenerating) {
                setBatchProgress(prev => ({
                    ...prev,
                    current: completed,
                    total: total,
                    // If we don't know the type from polling, keep previous or default to "processing"
                    type: prev.type || "processing",
                    currentPanelOrder: activePanel ? activePanel.order : (prev.currentPanelOrder || 0)
                }));
            }

            // Check if we are done
            checkCompletion(newPanels);

        } catch (err) {
            console.error("Failed to poll project:", err);
        }
    }, [projectId, isGenerating, setPanels, setProject, setOriginalPanels, setBatchProgress, checkCompletion]);

    /**
     * Fallback Polling Effect
     */
    useEffect(() => {
        // Stop polling if socket is connected
        if (isSocketConnected) {
            if (pollingIntervalRef.current) {
                clearInterval(pollingIntervalRef.current);
                pollingIntervalRef.current = null;
            }
            return;
        }

        // Only poll if we are supposedly generating
        if (!isGenerating) return;

        // Start polling
        pollingIntervalRef.current = setInterval(pollProject, 2000);

        return () => {
            if (pollingIntervalRef.current) {
                clearInterval(pollingIntervalRef.current);
                pollingIntervalRef.current = null;
            }
        };
    }, [isGenerating, isSocketConnected, pollProject]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
        };
    }, []);

    return {
        isSocketConnected,
    };
}
