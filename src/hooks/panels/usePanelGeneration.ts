import { useState, useCallback, useRef, useEffect } from "react";
import type { Episode, Panel, SpeechTrack } from "@/types/episode";

type SetEpisode = React.Dispatch<React.SetStateAction<Episode | null>>;

interface UsePanelGenerationProps {
    episodeId: string;
    panels: Panel[];
    setPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    setOriginalPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    setEpisode: SetEpisode;
    selectedPanel: Panel | undefined;
    toast: { success: (msg: string) => void; error: (msg: string) => void; info: (msg: string) => void };
    setTaskLastUpdate: React.Dispatch<React.SetStateAction<number>>;
}

export function usePanelGeneration({
    episodeId,
    panels,
    setPanels,
    setOriginalPanels,
    setEpisode,
    selectedPanel,
    toast,
    setTaskLastUpdate,
}: UsePanelGenerationProps) {
    // State
    const [isGenerating, setIsGenerating] = useState(false);
    const [regeneratingPanel, setRegeneratingPanel] = useState<string | null>(null);
    const [approvingPanel, setApprovingPanel] = useState<string | null>(null);
    const [generatingAudioPanel, setGeneratingAudioPanel] = useState<string | null>(null);
    const [currentGeneratingPanelOrder, setCurrentGeneratingPanelOrder] = useState<number | null>(null);

    // Refs
    const toastRef = useRef(toast);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    // Regenerate single panel
    const handleRegeneratePanel = useCallback(async (targetPanel?: Panel) => {
        const panelToRegenerate = targetPanel || selectedPanel;
        if (!panelToRegenerate) return;

        setRegeneratingPanel(panelToRegenerate.id);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/panels/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId: panelToRegenerate.id }),
            });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                const errorMessage = errorData.error || errorData.message || `HTTP ${res.status}: ${res.statusText}`;
                throw new Error(errorMessage);
            }
            const data = await res.json().catch(() => ({}));
            const result = data?.results?.[0];
            if (result?.status === "FAILED") {
                throw new Error(result.errorMessage || "创建任务失败");
            }
            toastRef.current.success("分镜重新生成任务已提交，可在任务队列查看进度");
            setTaskLastUpdate(Date.now());
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "重新生成失败";
            // If the error message starts with "无法生成", display it directly as it's a friendly message from backend
            if (errorMessage.startsWith("无法生成")) {
                toastRef.current.error(errorMessage);
            } else {
                toastRef.current.error(`重新生成失败：${errorMessage}`);
            }
        } finally {
            setRegeneratingPanel(null);
        }
    }, [selectedPanel, episodeId, setTaskLastUpdate]);

    // Approve panel
    const handleApprovePanel = useCallback(async () => {
        if (!selectedPanel) return;

        setApprovingPanel(selectedPanel.id);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/panels/${selectedPanel.id}/approve`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                const errorMessage = errorData.error || errorData.message || `HTTP ${res.status}: ${res.statusText}`;
                throw new Error(errorMessage);
            }

            await res.json();

            // Refresh episode data
            const episodeRes = await fetch(`/api/episodes/${episodeId}`);
            if (episodeRes.ok) {
                const episodeData = await episodeRes.json();
                setEpisode(episodeData);
                setPanels(episodeData.panels || []);
                setOriginalPanels(JSON.parse(JSON.stringify(episodeData.panels || [])));
            }

            toastRef.current.success("分镜已手动批准通过");
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "批准失败";
            toastRef.current.error(`批准失败：${errorMessage}`);
        } finally {
            setApprovingPanel(null);
        }
    }, [selectedPanel, episodeId, setEpisode, setPanels, setOriginalPanels]);

    // Generate audio for panel
    const handleGenerateAudio = useCallback(async () => {
        if (!selectedPanel) return;
        setGeneratingAudioPanel(selectedPanel.id);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/audio/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId: selectedPanel.id }),
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.message || "生成配音失败");
            }

            const data = await res.json();

            if (data.success && data.tracks) {
                // V2 API Response
                const tracks = data.tracks as SpeechTrack[];

                setPanels((prev) => prev.map((p) => {
                    if (p.id === selectedPanel.id) {
                        // Update soundDesignSpec with new tracks
                        // Handle potential string type if it comes from raw API, but locally it should be object
                        const currentSpec = typeof p.soundDesignSpec === 'string'
                            ? JSON.parse(p.soundDesignSpec)
                            : p.soundDesignSpec || {};

                        const newSpec = {
                            ...currentSpec,
                            speechTracks: tracks
                        };

                        return {
                            ...p,
                            soundDesignSpec: newSpec as object
                        };
                    }
                    return p;
                }));

                toastRef.current.success("配音生成成功");
            } else if (data.skipped) {
                toastRef.current.info(data.message || "该分镜没有可生成语音的内容");
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "配音生成过程中出现错误";
            toastRef.current.error(errorMessage);
        } finally {
            setGeneratingAudioPanel(null);
        }
    }, [selectedPanel, episodeId, setPanels]);

    // Retry all rejected panels
    const handleRetryRejectedPanels = useCallback(async () => {
        const rejectedPanels = panels.filter((p) => p.status === "REJECTED");
        if (rejectedPanels.length === 0) return;

        setIsGenerating(true);
        try {
            let failedToQueue = 0;
            for (const panel of rejectedPanels) {
                const res = await fetch(`/api/episodes/${episodeId}/panels/generate`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ panelId: panel.id }),
                });
                if (!res.ok) {
                    const errorData = await res.json().catch(() => ({}));
                    console.error(`Failed to retry panel ${panel.id}:`, errorData);
                    failedToQueue++;
                    continue;
                }
                const data = await res.json().catch(() => ({}));
                const result = data?.results?.[0];
                if (result?.status === "FAILED") {
                    console.error(`Failed to queue panel ${panel.id}:`, result);
                    failedToQueue++;
                }
            }
            if (failedToQueue > 0) {
                toastRef.current.error(`有 ${failedToQueue} 个分镜未能创建任务`);
            }
            const queuedCount = rejectedPanels.length - failedToQueue;
            if (queuedCount > 0) {
                toastRef.current.success(`已提交 ${queuedCount} 个失败分镜的重试任务`);
            }
            setTaskLastUpdate(Date.now());

            // Refresh episode data
            const episodeRes = await fetch(`/api/episodes/${episodeId}`);
            if (episodeRes.ok) {
                const episodeData = await episodeRes.json();
                setEpisode(episodeData);
                setPanels(episodeData.panels || []);
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "重试失败";
            toastRef.current.error(`重试失败分镜时出错：${errorMessage}`);
        } finally {
            setIsGenerating(false);
        }
    }, [panels, episodeId, setEpisode, setPanels, setTaskLastUpdate]);

    return {
        // State
        isGenerating,
        setIsGenerating,
        regeneratingPanel,
        approvingPanel,
        generatingAudioPanel,
        currentGeneratingPanelOrder,
        setCurrentGeneratingPanelOrder,

        // Handlers
        handleRegeneratePanel,
        handleApprovePanel,
        handleGenerateAudio,
        handleRetryRejectedPanels,
    };
}
