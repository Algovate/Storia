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

    useEffect(() => {
        panelsRef.current = panels;
    }, [panels]);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    // WebSocket handlers for real-time panel updates
    const handlePanelUpdate = useCallback((payload: PanelUpdatePayload) => {
        setPanels(prev => prev.map(panel =>
            panel.id === payload.panelId
                ? {
                    ...panel,
                    status: payload.status as Panel["status"],
                    imageUrl: payload.imageUrl ?? panel.imageUrl,
                    audioUrl: payload.audioUrl ?? panel.audioUrl,
                    videoUrl: payload.videoUrl ?? panel.videoUrl,
                    errorMessage: payload.errorMessage ?? panel.errorMessage,
                }
                : panel
        ));

        // Check if generation is complete (no more GENERATING/CHECKING panels)
        const stillGenerating = panelsRef.current.some(p =>
            p.status === "GENERATING" || p.status === "CHECKING"
        );
        if (!stillGenerating && isGenerating) {
            setIsGenerating(false);
            setCurrentGeneratingPanelOrder(null);
            toastRef.current.success("生成任务结束");
        }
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

    // Initialize WebSocket connection
    const { isConnected: isSocketConnected } = useSocket({
        projectId,
        onPanelUpdate: handlePanelUpdate,
        onBatchProgress: handleBatchProgress,
        enabled: true,
    });

    // Fallback polling - only active when WebSocket is disconnected and generation is running
    useEffect(() => {
        // Skip polling if WebSocket is connected - we get real-time updates
        if (isSocketConnected) {
            if (pollingIntervalRef.current) {
                clearInterval(pollingIntervalRef.current);
                pollingIntervalRef.current = null;
            }
            return;
        }

        if (!isGenerating) return;

        // Poll for updates as fallback
        pollingIntervalRef.current = setInterval(async () => {
            try {
                const response = await fetch(`/api/projects/${projectId}?timestamp=${Date.now()}`);
                if (response.ok) {
                    const data = await response.json();
                    const newPanels = data.panels || [];
                    const completedCount = newPanels.filter((p: Panel) => p.imageUrl || p.status === "APPROVED").length;

                    // Find currently generating panel
                    const generatingPanel = newPanels.find((p: Panel) =>
                        p.status === "GENERATING" || p.status === "CHECKING"
                    );
                    if (generatingPanel) {
                        setCurrentGeneratingPanelOrder(generatingPanel.order + 1);
                    } else {
                        setCurrentGeneratingPanelOrder(null);
                    }

                    setPanels(newPanels);
                    setProject(data);
                    setOriginalPanels(JSON.parse(JSON.stringify(newPanels)));

                    if (!generatingPanel) {
                        setIsGenerating(false);
                        setCurrentGeneratingPanelOrder(null);
                        if (pollingIntervalRef.current) {
                            clearInterval(pollingIntervalRef.current);
                            pollingIntervalRef.current = null;
                        }
                        // Only show success message if we actually have new completed items
                        const currentCompleted = panelsRef.current.filter((p) => p.imageUrl || p.status === "APPROVED").length;
                        if (completedCount > currentCompleted) {
                            toastRef.current.success("生成任务结束");
                        }
                    }
                }
            } catch (err) {
                console.error("Failed to poll project:", err);
            }
        }, 2000);

        return () => {
            if (pollingIntervalRef.current) {
                clearInterval(pollingIntervalRef.current);
                pollingIntervalRef.current = null;
            }
        };
    }, [isGenerating, projectId, isSocketConnected, setPanels, setProject, setOriginalPanels, setIsGenerating, setCurrentGeneratingPanelOrder]);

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
