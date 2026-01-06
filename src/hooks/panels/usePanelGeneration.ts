import { useState, useCallback, useRef, useEffect } from "react";
import type { Panel } from "@/types/episode";

interface UsePanelGenerationProps {
    projectId: string;
    panels: Panel[];
    setPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    setOriginalPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    setProject: React.Dispatch<React.SetStateAction<unknown>>;
    selectedPanel: Panel | undefined;
    toast: { success: (msg: string) => void; error: (msg: string) => void; info: (msg: string) => void };
    setTaskLastUpdate: React.Dispatch<React.SetStateAction<number>>;
}

export function usePanelGeneration({
    projectId,
    panels,
    setPanels,
    setOriginalPanels,
    setProject,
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
    const handleRegeneratePanel = useCallback(async () => {
        if (!selectedPanel) return;

        setRegeneratingPanel(selectedPanel.id);
        try {
            const res = await fetch(`/api/episodes/${projectId}/panels/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId: selectedPanel.id }),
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
            toastRef.current.error(`重新生成失败: ${errorMessage}`);
        } finally {
            setRegeneratingPanel(null);
        }
    }, [selectedPanel, projectId, setTaskLastUpdate]);

    // Approve panel
    const handleApprovePanel = useCallback(async () => {
        if (!selectedPanel) return;

        setApprovingPanel(selectedPanel.id);
        try {
            const res = await fetch(`/api/episodes/${projectId}/panels/${selectedPanel.id}/approve`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                const errorMessage = errorData.error || errorData.message || `HTTP ${res.status}: ${res.statusText}`;
                throw new Error(errorMessage);
            }

            await res.json();

            // Refresh project data
            const projectRes = await fetch(`/api/episodes/${projectId}`);
            if (projectRes.ok) {
                const projectData = await projectRes.json();
                setProject(projectData);
                setPanels(projectData.panels || []);
                setOriginalPanels(JSON.parse(JSON.stringify(projectData.panels || [])));
            }

            toastRef.current.success("分镜已手动批准通过");
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "批准失败";
            toastRef.current.error(`批准失败: ${errorMessage}`);
        } finally {
            setApprovingPanel(null);
        }
    }, [selectedPanel, projectId, setProject, setPanels, setOriginalPanels]);

    // Generate audio for panel
    const handleGenerateAudio = useCallback(async () => {
        if (!selectedPanel) return;
        setGeneratingAudioPanel(selectedPanel.id);
        try {
            const res = await fetch(`/api/episodes/${projectId}/audio/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId: selectedPanel.id }),
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.message || "生成配音失败");
            }

            const data = await res.json();

            // Handle skipped response (no speech content)
            if (data.skipped) {
                toastRef.current.info(data.message || "该分镜没有可生成语音的内容");
                return;
            }

            // Handle async task response
            if (data.taskId) {
                toastRef.current.info("配音生成任务已提交");
                setTaskLastUpdate(Date.now());
                // The global task queue will track progress.
                // We clear the local loading state immediately as it's now an async background task.
            } else if (data.audioUrl) {
                // Fallback for synchronous behavior (if API reverts or mixed behavior)
                setPanels((prev) => prev.map((p) => (p.id === selectedPanel.id ? { ...p, audioUrl: data.audioUrl } : p)));
                toastRef.current.success("配音生成成功");
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "配音生成过程中出现错误";
            toastRef.current.error(errorMessage);
        } finally {
            setGeneratingAudioPanel(null);
        }
    }, [selectedPanel, projectId, setPanels, setTaskLastUpdate]);

    // Retry all rejected panels
    const handleRetryRejectedPanels = useCallback(async () => {
        const rejectedPanels = panels.filter((p) => p.status === "REJECTED");
        if (rejectedPanels.length === 0) return;

        setIsGenerating(true);
        try {
            let failedToQueue = 0;
            for (const panel of rejectedPanels) {
                const res = await fetch(`/api/episodes/${projectId}/panels/generate`, {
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

            // Refresh project data
            const projectRes = await fetch(`/api/episodes/${projectId}`);
            if (projectRes.ok) {
                const projectData = await projectRes.json();
                setProject(projectData);
                setPanels(projectData.panels || []);
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "重试失败";
            toastRef.current.error(`重试失败分镜时出错: ${errorMessage}`);
        } finally {
            setIsGenerating(false);
        }
    }, [panels, projectId, setProject, setPanels, setTaskLastUpdate]);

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
