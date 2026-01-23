import { useCallback, useEffect, useRef, useState } from "react";
import type { Episode, Panel } from "@/types/episode";
import type { BatchProgressPayload, PanelUpdatePayload, TaskUpdatePayload } from "@/types/socket";
import { useToast } from "@/components/ui";
import { useSocket } from "@/hooks/useSocket";

interface UsePanelsDataOptions {
    episodeId: string;
    onBatchTaskUpdateRef: React.MutableRefObject<(payload: TaskUpdatePayload) => void>;
    setBatchProgress: (progress: { current: number; total: number; type: string; currentPanelOrder: number }) => void;
}

type InitializeConfigs = (panels: Panel[], videoGenConfig: Episode["videoGenerationConfig"]) => void;

export function usePanelsData({
    episodeId,
    onBatchTaskUpdateRef,
    setBatchProgress,
}: UsePanelsDataOptions) {
    const toast = useToast();
    const toastRef = useRef(toast);

    const [isLoading, setIsLoading] = useState(true);
    const [episode, setEpisode] = useState<Episode | null>(null);
    const [panels, setPanels] = useState<Panel[]>([]);
    const [originalPanels, setOriginalPanels] = useState<Panel[]>([]);
    const [taskLastUpdate, setTaskLastUpdate] = useState<number>(0);
    const [taskProgressMap, setTaskProgressMap] = useState<Record<string, number>>({});
    const [isGenerating, setIsGenerating] = useState(false);
    const [currentGeneratingPanelOrder, setCurrentGeneratingPanelOrder] = useState<number | null>(null);

    const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const panelsRef = useRef(panels);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    useEffect(() => {
        panelsRef.current = panels;
    }, [panels]);

    useEffect(() => {
        const pollingInterval = pollingIntervalRef.current;
        return () => {
            if (pollingInterval) clearInterval(pollingInterval);
        };
    }, []);

    const initializeConfigsRef = useRef<InitializeConfigs>(() => {});

    const setInitializeConfigs = useCallback((handler: InitializeConfigs) => {
        initializeConfigsRef.current = handler;
    }, []);

    useEffect(() => {
        if (!episodeId) return;

        async function fetchEpisode() {
            try {
                const res = await fetch(`/api/episodes/${episodeId}`);
                if (!res.ok) throw new Error("Failed to fetch episode");
                const data = await res.json();
                setEpisode(data);
                const fetchedPanels = data.panels || [];
                setPanels(fetchedPanels);
                setOriginalPanels(JSON.parse(JSON.stringify(fetchedPanels)));
                initializeConfigsRef.current(fetchedPanels, data.videoGenerationConfig);
            } catch {
                toastRef.current.error("加载剧集失败");
            } finally {
                setIsLoading(false);
            }
        }

        fetchEpisode();
    }, [episodeId]);

    const handlePanelUpdate = useCallback((payload: PanelUpdatePayload) => {
        setPanels((prev) => prev.map((panel) => (
            panel.id === payload.panelId
                ? {
                    ...panel,
                    status: payload.status as Panel["status"],
                    imageUrl: payload.imageUrl ?? panel.imageUrl,
                    keyframes: payload.keyframes ?? panel.keyframes,
                    audioUrl: payload.audioUrl ?? panel.audioUrl,
                    videoUrl: payload.videoUrl ?? panel.videoUrl,
                    errorMessage: payload.errorMessage ?? panel.errorMessage,
                }
                : panel
        )));

        const stillGenerating = panelsRef.current.some((panel) =>
            panel.status === "GENERATING" || panel.status === "CHECKING"
        );

        if (!stillGenerating && isGenerating) {
            setIsGenerating(false);
            setCurrentGeneratingPanelOrder(null);
            toastRef.current.success("生成任务结束");
        }
    }, [isGenerating]);

    const handleTaskUpdate = useCallback((payload: TaskUpdatePayload) => {
        if (payload.panelId && payload.progress !== undefined) {
            setTaskProgressMap((prev) => ({
                ...prev,
                [payload.panelId!]: payload.progress ?? 0,
            }));
        }
        onBatchTaskUpdateRef.current(payload);
    }, [onBatchTaskUpdateRef]);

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
    }, [setBatchProgress]);

    const { isConnected: isSocketConnected } = useSocket({
        episodeId: episodeId,
        onPanelUpdate: handlePanelUpdate,
        onTaskUpdate: handleTaskUpdate,
        onBatchProgress: handleBatchProgress,
        enabled: true,
    });

    useEffect(() => {
        if (isSocketConnected) {
            if (pollingIntervalRef.current) {
                clearInterval(pollingIntervalRef.current);
                pollingIntervalRef.current = null;
            }
            return;
        }

        if (!isGenerating) return;

        pollingIntervalRef.current = setInterval(async () => {
            try {
                const response = await fetch(`/api/episodes/${episodeId}?timestamp=${Date.now()}`);
                if (response.ok) {
                    const data = await response.json();
                    const newPanels = data.panels || [];
                    const completedCount = newPanels.filter((panel: Panel) => panel.imageUrl || panel.status === "APPROVED").length;

                    const generatingPanel = newPanels.find((panel: Panel) =>
                        panel.status === "GENERATING" || panel.status === "CHECKING"
                    );

                    if (generatingPanel) {
                        setCurrentGeneratingPanelOrder(generatingPanel.order + 1);
                    } else {
                        setCurrentGeneratingPanelOrder(null);
                    }

                    setPanels(newPanels);
                    setEpisode(data);
                    setOriginalPanels(JSON.parse(JSON.stringify(newPanels)));

                    if (!generatingPanel) {
                        setIsGenerating(false);
                        setCurrentGeneratingPanelOrder(null);
                        if (pollingIntervalRef.current) {
                            clearInterval(pollingIntervalRef.current);
                            pollingIntervalRef.current = null;
                        }
                        const currentCompleted = panelsRef.current.filter((panel) => panel.imageUrl || panel.status === "APPROVED").length;
                        if (completedCount > currentCompleted) {
                            toastRef.current.success("生成任务结束");
                        }
                    }
                }
            } catch (err) {
                console.error("Failed to poll episode:", err);
            }
        }, 2000);

        return () => {
            if (pollingIntervalRef.current) {
                clearInterval(pollingIntervalRef.current);
                pollingIntervalRef.current = null;
            }
        };
    }, [episodeId, isGenerating, isSocketConnected]);

    const refetchEpisode = useCallback(async () => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}`);
            if (res.ok) {
                const data = await res.json();
                setEpisode(data);
                const updatedPanels = data.panels || [];
                setPanels(updatedPanels);
                setOriginalPanels(JSON.parse(JSON.stringify(updatedPanels)));
            }
        } catch (error) {
            console.error("Failed to refetch episode:", error);
        }
    }, [episodeId]);

    return {
        isLoading,
        episode,
        setEpisode,
        panels,
        setPanels,
        originalPanels,
        setOriginalPanels,
        taskLastUpdate,
        setTaskLastUpdate,
        taskProgressMap,
        isGenerating,
        setIsGenerating,
        currentGeneratingPanelOrder,
        setCurrentGeneratingPanelOrder,
        refetchEpisode,
        setInitializeConfigs,
        toastRef,
        panelsRef,
    };
}
