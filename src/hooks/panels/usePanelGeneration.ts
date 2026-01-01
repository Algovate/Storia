import { useState, useCallback, useRef, useEffect } from "react";
import type { Panel } from "@/types/project";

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
    const singlePanelPollRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            // eslint-disable-next-line react-hooks/exhaustive-deps
            const pollRef = singlePanelPollRef.current;
            if (pollRef) clearInterval(pollRef);
        };
    }, []);

    // Regenerate single panel
    const handleRegeneratePanel = useCallback(async () => {
        if (!selectedPanel) return;
        if (singlePanelPollRef.current) clearInterval(singlePanelPollRef.current);

        setRegeneratingPanel(selectedPanel.id);
        try {
            const res = await fetch(`/api/projects/${projectId}/panels/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId: selectedPanel.id }),
            });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                const errorMessage = errorData.error || errorData.message || `HTTP ${res.status}: ${res.statusText}`;
                throw new Error(errorMessage);
            }
            toastRef.current.success("开始重新生成该分镜...");
            setTaskLastUpdate(Date.now());

            // Poll for completion (fallback for non-WebSocket)
            singlePanelPollRef.current = setInterval(async () => {
                try {
                    const projectRes = await fetch(`/api/projects/${projectId}`);
                    if (projectRes.ok) {
                        const projectData = await projectRes.json();
                        const updatedPanel = projectData.panels?.find((p: Panel) => p.id === selectedPanel.id);
                        if (updatedPanel?.imageUrl) {
                            setProject(projectData);
                            setPanels(projectData.panels || []);
                            setOriginalPanels(JSON.parse(JSON.stringify(projectData.panels || [])));
                            if (singlePanelPollRef.current) clearInterval(singlePanelPollRef.current);
                            setRegeneratingPanel(null);
                            toastRef.current.success("分镜重新生成完成");
                        }
                    }
                } catch (err) {
                    console.error("Failed to poll panel:", err);
                }
            }, 2000);

            // Timeout after 60s
            setTimeout(() => {
                if (singlePanelPollRef.current) clearInterval(singlePanelPollRef.current);
                setRegeneratingPanel(null);
            }, 60000);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "重新生成失败";
            toastRef.current.error(`重新生成失败: ${errorMessage}`);
            setRegeneratingPanel(null);
        }
    }, [selectedPanel, projectId, setProject, setPanels, setOriginalPanels]);

    // Approve panel
    const handleApprovePanel = useCallback(async () => {
        if (!selectedPanel) return;

        setApprovingPanel(selectedPanel.id);
        try {
            const res = await fetch(`/api/projects/${projectId}/panels/${selectedPanel.id}/approve`, {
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
            const projectRes = await fetch(`/api/projects/${projectId}`);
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
            const res = await fetch(`/api/projects/${projectId}/audio/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId: selectedPanel.id }),
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.message || "生成配音失败");
            }

            const data = await res.json();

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
            for (const panel of rejectedPanels) {
                const res = await fetch(`/api/projects/${projectId}/panels/generate`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ panelId: panel.id }),
                });
                if (!res.ok) {
                    const errorData = await res.json().catch(() => ({}));
                    console.error(`Failed to retry panel ${panel.id}:`, errorData);
                }
            }
            toastRef.current.success(`已开始重试 ${rejectedPanels.length} 个失败的分镜`);

            // Refresh project data
            const projectRes = await fetch(`/api/projects/${projectId}`);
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
    }, [panels, projectId, setProject, setPanels]);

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
