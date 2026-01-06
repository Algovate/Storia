import { useState, useEffect, useRef, useCallback } from "react";
import type { Episode, Panel } from "@/types/episode";
import type { PanelUpdatePayload, BatchProgressPayload, TaskUpdatePayload } from "@/types/socket";
import { useToast } from "@/components/ui";
import { useSocket } from "@/hooks/useSocket";

interface UsePanelsPageDataOptions {
    episodeId: string;
    initializeConfigs: (panels: Panel[], videoGenConfig: unknown) => void;
    onBatchTaskUpdate: (payload: TaskUpdatePayload) => void;
    setIsGenerating: (value: boolean) => void;
    setCurrentGeneratingPanelOrder: (value: number | null) => void;
    setBatchProgress: (progress: { current: number; total: number; type: string; currentPanelOrder: number }) => void;
}

export function usePanelsPageData({
    episodeId,
    initializeConfigs,
    onBatchTaskUpdate,
    setIsGenerating,
    setCurrentGeneratingPanelOrder,
    setBatchProgress,
}: UsePanelsPageDataOptions) {
    const toast = useToast();
    const toastRef = useRef(toast);

    // Core state
    const [isLoading, setIsLoading] = useState(true);
    const [episode, setEpisode] = useState<Episode | null>(null);
    const [panels, setPanels] = useState<Panel[]>([]);
    const [originalPanels, setOriginalPanels] = useState<Panel[]>([]);
    const [selectedPanelIndex, setSelectedPanelIndex] = useState(0);
    const [taskLastUpdate, setTaskLastUpdate] = useState<number>(0);
    const [taskProgressMap, setTaskProgressMap] = useState<Record<string, number>>({});

    // Refs for polling
    const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const singlePanelPollRef = useRef<NodeJS.Timeout | null>(null);
    const panelsRef = useRef(panels);
    const isGeneratingRef = useRef(false);

    // Keep refs in sync
    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    useEffect(() => {
        panelsRef.current = panels;
    }, [panels]);

    // Cleanup intervals on unmount
    useEffect(() => {
        return () => {
            const polling = pollingIntervalRef.current;
            const single = singlePanelPollRef.current;
            if (polling) clearInterval(polling);
            if (single) clearInterval(single);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Fetch episode data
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
                initializeConfigs(fetchedPanels, data.videoGenerationConfig);
            } catch {
                toastRef.current.error("加载剧集失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchEpisode();
    }, [episodeId, initializeConfigs]);

    // WebSocket handlers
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

        // Check if generation is complete
        const stillGenerating = panelsRef.current.some(p =>
            p.status === "GENERATING" || p.status === "CHECKING"
        );
        if (!stillGenerating && isGeneratingRef.current) {
            setIsGenerating(false);
            setCurrentGeneratingPanelOrder(null);
            toastRef.current.success("生成任务结束");
        }
    }, [setIsGenerating, setCurrentGeneratingPanelOrder]);

    const handleTaskUpdate = useCallback((payload: TaskUpdatePayload) => {
        if (payload.panelId && payload.progress !== undefined) {
            setTaskProgressMap(prev => ({
                ...prev,
                [payload.panelId!]: payload.progress!
            }));
        }
        onBatchTaskUpdate(payload);
    }, [onBatchTaskUpdate]);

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

    // Initialize WebSocket
    const { isConnected: isSocketConnected } = useSocket({
        episodeId,
        onPanelUpdate: handlePanelUpdate,
        onTaskUpdate: handleTaskUpdate,
        onBatchProgress: handleBatchProgress,
        enabled: true,
    });

    // Handle target duration change
    const handleTargetDurationChange = useCallback(async (value: number) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ targetDuration: value }),
            });
            if (!res.ok) throw new Error("Failed to update target duration");
            const updated = await res.json();
            setEpisode(updated);
            toastRef.current.success("目标时长已更新");
        } catch (error) {
            console.error("Failed to update target duration:", error);
            toastRef.current.error("目标时长更新失败");
            throw error;
        }
    }, [episodeId]);

    // Refetch episode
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

    // Derived values
    const selectedPanel = panels[selectedPanelIndex];

    const panelsWithAudio = panels.filter((p) => p.audioUrl).length;
    const panelsWithVideo = panels.filter((p) => p.videoUrl).length;
    const panelsWithSfx = panels.filter((p) => {
        try {
            if (!p.soundDesignSpec) return false;
            let spec;
            if (typeof p.soundDesignSpec === 'string') {
                spec = JSON.parse(p.soundDesignSpec);
            } else {
                spec = p.soundDesignSpec;
            }
            const hasBgm = spec.bgm?.trackId && spec.bgm.action === 'start';
            const hasSfx = spec.soundEffects?.some((s: { trackId?: string }) => s.trackId);
            return hasBgm || hasSfx;
        } catch {
            return false;
        }
    }).length;
    const generatedCount = panels.filter((p) => p.imageUrl || p.status === "APPROVED").length;

    // Set generating ref when it changes
    const setIsGeneratingWithRef = useCallback((value: boolean) => {
        isGeneratingRef.current = value;
        setIsGenerating(value);
    }, [setIsGenerating]);

    return {
        // Core state
        isLoading,
        episode,
        project: episode, // Legacy support
        setEpisode,
        panels,
        setPanels,
        originalPanels,
        setOriginalPanels,
        selectedPanelIndex,
        setSelectedPanelIndex,
        selectedPanel,
        taskLastUpdate,
        setTaskLastUpdate,
        taskProgressMap,

        // Connection
        isSocketConnected,

        // Derived counts
        generatedCount,
        panelsWithAudio,
        panelsWithVideo,
        panelsWithSfx,

        // Actions
        handleTargetDurationChange,
        refetchEpisode,
        setIsGeneratingWithRef,

        // Refs for external use
        toastRef,
        pollingIntervalRef,
        panelsRef,
    };
}
