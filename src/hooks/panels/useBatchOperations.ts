import { useState, useCallback, useRef, useEffect } from "react";
import type { Panel, Project } from "@/types/project";
import { isSpeakableText } from "@/lib/ttsUtils";

interface VideoConfig {
    duration: number;
    cameraMotion: string;
    transitionType: string;
    bgmMood: string;
}

interface UseBatchOperationsProps {
    projectId: string;
    project: Project | null;
    panels: Panel[];
    setPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    setProject: React.Dispatch<React.SetStateAction<unknown>>;
    videoConfigs: Map<string, VideoConfig>;
    setIsGenerating: React.Dispatch<React.SetStateAction<boolean>>;
    setCurrentGeneratingPanelOrder: React.Dispatch<React.SetStateAction<number | null>>;
    toast: { success: (msg: string) => void; error: (msg: string) => void; info: (msg: string) => void; warning: (msg: string) => void };
    setTaskLastUpdate?: React.Dispatch<React.SetStateAction<number>>;
}

export function useBatchOperations({
    projectId,
    project,
    panels,
    setPanels,
    // setProject,
    videoConfigs,
    setIsGenerating,
    setCurrentGeneratingPanelOrder,
    toast,
    setTaskLastUpdate,
}: UseBatchOperationsProps) {
    // State
    const [selectedPanelIds, setSelectedPanelIds] = useState<Set<string>>(new Set());
    const [isBatchMode, setIsBatchMode] = useState(false);
    const [isBatchOperating, setIsBatchOperating] = useState(false);
    const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0, type: "", currentPanelOrder: 0 });

    // Refs
    const toastRef = useRef(toast);
    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    // Toggle batch mode
    const toggleBatchMode = useCallback(() => {
        if (!isBatchMode) {
            setIsBatchMode(true);
            setSelectedPanelIds(new Set(panels.map(p => p.id)));
        } else {
            setIsBatchMode(false);
            setSelectedPanelIds(new Set());
        }
    }, [isBatchMode, panels]);

    // Select/deselect all
    const toggleSelectAll = useCallback(() => {
        if (selectedPanelIds.size === panels.length) {
            setSelectedPanelIds(new Set());
        } else {
            setSelectedPanelIds(new Set(panels.map(p => p.id)));
        }
    }, [selectedPanelIds.size, panels]);

    // Unified batch generation handler
    const handleBatchGenerate = useCallback(async (type: 'image' | 'audio' | 'video', mode: 'fill' | 'force') => {
        let targetPanels: Panel[] = [];

        // Base scope
        const scope = (isBatchMode && selectedPanelIds.size > 0)
            ? panels.filter(p => selectedPanelIds.has(p.id))
            : panels;

        switch (type) {
            case 'image':
                if (mode === 'fill') {
                    targetPanels = scope.filter(p => !p.imageUrl || p.status === 'REJECTED' || p.status === 'FAILED');
                } else {
                    targetPanels = scope;
                }
                break;
            case 'audio':
                const audioCandidates = scope.filter(p => p.imageUrl && isSpeakableText(p.dialogue || p.narration));
                if (mode === 'fill') {
                    targetPanels = audioCandidates.filter(p => !p.audioUrl);
                } else {
                    targetPanels = audioCandidates;
                }
                break;
            case 'video':
                const videoCandidates = scope.filter(p => p.imageUrl);
                if (mode === 'fill') {
                    targetPanels = videoCandidates.filter(p => !p.videoUrl);
                } else {
                    targetPanels = videoCandidates;
                }
                break;
        }

        if (targetPanels.length === 0) {
            const typeNames = { image: "图片", audio: "音频", video: "视频" };
            const actionName = mode === 'fill' ? "生成" : "重新生成";
            toastRef.current.warning(`没有可${actionName}${typeNames[type]}的分镜`);
            return;
        }

        // Set state
        if (type === 'image') {
            setIsGenerating(true);
        } else {
            setIsBatchOperating(true);
            setBatchProgress({ current: 0, total: targetPanels.length, type: type === 'audio' ? "音频" : "视频", currentPanelOrder: 0 });
        }

        const typeNames = { image: "图片", audio: "音频", video: "视频" };
        toastRef.current.info(`开始${mode === 'fill' ? "" : "重新"}生成 ${targetPanels.length} 个分镜${typeNames[type]}...`);

        let successCount = 0;
        for (let i = 0; i < targetPanels.length; i++) {
            const panel = targetPanels[i];

            if (type !== 'image') {
                setBatchProgress({
                    current: i + 1,
                    total: targetPanels.length,
                    type: type === 'audio' ? "音频" : "视频",
                    currentPanelOrder: panel.order + 1
                });
            } else {
                setCurrentGeneratingPanelOrder(panel.order + 1);
            }

            try {
                let res;
                if (type === 'image') {
                    res = await fetch(`/api/projects/${projectId}/panels/generate`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ panelId: panel.id }),
                    });
                } else if (type === 'audio') {
                    res = await fetch(`/api/projects/${projectId}/audio/generate`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ panelId: panel.id }),
                    });
                } else { // video
                    const videoModel = project?.videoModel || 'local-ffmpeg';

                    // Use shared shots/generate API which supports both Local and AI models
                    res = await fetch(`/api/projects/${projectId}/shots/generate`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            panelId: panel.id,
                            model: videoModel,
                            skipInference: videoModel === 'local-ffmpeg'
                        }),
                    });
                }

                if (res.ok) {
                    if (type === 'image') {
                        const data = await res.json().catch(() => null);
                        const result = data?.results?.[0];

                        if (result?.panelId === panel.id) {
                            setPanels((prev) => prev.map((p) => (
                                p.id === panel.id
                                    ? {
                                        ...p,
                                        status: result.status ?? p.status,
                                        imageUrl: result.imageUrl ?? p.imageUrl,
                                        errorMessage: result.errorMessage ?? p.errorMessage,
                                    }
                                    : p
                            )));
                        }

                        successCount++;
                    } else {
                        const data = await res.json();

                        // Handle batch update based on type
                        if (type === 'audio') {
                            setPanels((prev) => prev.map((p) => (p.id === panel.id ? { ...p, audioUrl: data.audioUrl } : p)));
                            successCount++;
                        } else if (type === 'video') {
                            const result = data.results?.[0];
                            const currentVideoModel = project?.videoModel || 'local-ffmpeg';

                            if (data.summary?.async) {
                                // Async task started - success for now (will be tracked by TaskQueue)
                                if (result?.taskId) {
                                    if (setTaskLastUpdate) setTaskLastUpdate(Date.now());
                                }
                            } else {
                                // Sync result
                                if (result?.videoUrl) {
                                    setPanels((prev) => prev.map((p) => (p.id === panel.id ? { ...p, videoUrl: result.videoUrl, videoModel: currentVideoModel } : p)));
                                    successCount++;
                                }
                            }
                        }
                    }
                } else {
                    console.error(`Failed to generate ${type} for panel ${panel.id}`);
                }
            } catch (error) {
                console.error(`Failed to generate ${type} for panel ${panel.id}:`, error);
            }
        }

        // Cleanup
        if (type !== 'image') {
            setIsBatchOperating(false);
            setBatchProgress({ current: 0, total: 0, type: "", currentPanelOrder: 0 });
            toastRef.current.success(`${type === 'audio' ? "音频" : "视频"}生成完成：${successCount}/${targetPanels.length} 成功`);
        } else {
            setIsGenerating(false);
            setCurrentGeneratingPanelOrder(null);
            toastRef.current.success(`已完成生成 ${targetPanels.length} 个分镜图片`);
        }
    }, [isBatchMode, selectedPanelIds, panels, project, videoConfigs, projectId, setPanels, setIsGenerating, setCurrentGeneratingPanelOrder, setTaskLastUpdate]);

    return {
        // State
        selectedPanelIds,
        setSelectedPanelIds,
        isBatchMode,
        setIsBatchMode,
        isBatchOperating,
        batchProgress,
        setBatchProgress,

        // Handlers
        toggleBatchMode,
        toggleSelectAll,
        handleBatchGenerate,
    };
}
