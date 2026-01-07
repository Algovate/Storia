import { useState, useCallback, useRef, useEffect } from "react";
import type { Panel, Episode } from "@/types/episode";
import type { TaskUpdatePayload } from "@/types/socket";
import { isSpeakableText } from "@/lib/tts/utils";
import { useAsyncTaskWaiter } from "@/hooks/useAsyncTaskWaiter";

interface VideoConfig {
    duration: number;
    cameraMotion: string;
    transitionType: string;
    bgmMood: string;
}

interface UseBatchOperationsProps {
    episodeId: string;
    episode: Episode | null;
    skipConsistencyCheck: boolean;
    panels: Panel[];
    setPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    setEpisode: React.Dispatch<React.SetStateAction<unknown>>;
    videoConfigs: Map<string, VideoConfig>;
    setIsGenerating: React.Dispatch<React.SetStateAction<boolean>>;
    setCurrentGeneratingPanelOrder: React.Dispatch<React.SetStateAction<number | null>>;
    toast: { success: (msg: string) => void; error: (msg: string) => void; info: (msg: string) => void; warning: (msg: string) => void };
    setTaskLastUpdate?: React.Dispatch<React.SetStateAction<number>>;
}

export function useBatchOperations({
    episodeId,
    episode,
    skipConsistencyCheck,
    panels,
    setPanels,
    // setEpisode,
    // videoConfigs,
    // setIsGenerating,
    // setCurrentGeneratingPanelOrder,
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

    // Use shared async task waiter hook
    // Disable internal socket because this hook receives updates via handleTaskUpdate prop from parent
    const { waitForTask, handleTaskComplete } = useAsyncTaskWaiter<TaskUpdatePayload>({
        episodeId: episodeId,
        resolveResult: (payload) => payload,
        timeoutMs: 240000,
        enabled: false
    });


    const handleTaskUpdate = handleTaskComplete;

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


    // --- Generation Handlers ---

    // 1. Image Generation
    const generateImages = useCallback(async (targetPanels: Panel[]) => {
        let successCount = 0;
        const promises = targetPanels.map(async (panel) => {
            try {
                console.log(`[useBatchOperations] Generating panel ${panel.id}, skipConsistencyCheck = ${skipConsistencyCheck}`);
                const res = await fetch(`/api/episodes/${episodeId}/panels/generate`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ panelId: panel.id, skipConsistencyCheck }),
                });

                if (res && res.ok) {
                    const data = await res.json().catch(() => null);

                    // Handle Async Response
                    if (res.status === 202 && data?.results?.[0]?.taskId) {
                        const taskId = data.results[0].taskId;
                        // Trigger task queue UI refresh
                        if (setTaskLastUpdate) setTaskLastUpdate(Date.now());
                        const task = await waitForTask(taskId);

                        // Handle task result based on status
                        if (task.status === "SUCCEEDED") {
                            setPanels((prev) => prev.map((p) => (
                                p.id === panel.id
                                    ? {
                                        ...p,
                                        status: "APPROVED",
                                        imageUrl: task.resultUrl ?? p.imageUrl,
                                    }
                                    : p
                            )));
                            successCount++;
                        } else {
                            // FAILED or TIMEOUT
                            console.log(`Panel ${panel.id} generation result: ${task.status} - ${task.error || 'No details'}`);
                            setPanels((prev) => prev.map((p) => (
                                p.id === panel.id
                                    ? {
                                        ...p,
                                        status: task.status === "TIMEOUT" ? "FAILED" : "REJECTED",
                                        errorMessage: task.error,
                                        imageUrl: task.resultUrl ?? p.imageUrl, // Keep rejected image
                                    }
                                    : p
                            )));
                        }
                    } else {
                        // Legacy/Fallback (Sync)
                        const result = data?.results?.[0];
                        if (result) {
                            setPanels(prev => prev.map(p => p.id === result.panelId ? { ...p, ...result } : p));
                            if (result.status === "APPROVED" || result.status === "GENERATED") successCount++;
                        }
                    }
                } else {
                    console.warn(`API request failed for panel ${panel.id}`);
                    setPanels((prev) => prev.map((p) => (
                        p.id === panel.id ? { ...p, status: "FAILED" } : p
                    )));
                }
            } catch (error) {
                console.warn(`Network error generating panel ${panel.id}:`, error);
                setPanels((prev) => prev.map((p) => (
                    p.id === panel.id ? { ...p, status: "FAILED" } : p
                )));
            } finally {
                // Update progress
                setBatchProgress(prev => ({ ...prev, current: prev.current + 1 }));
            }
        });

        await Promise.all(promises);

        if (successCount === targetPanels.length) {
            toastRef.current.success(`全部 ${successCount} 个图片生成成功`);
        } else if (successCount > 0) {
            toastRef.current.warning(`生成完成：成功 ${successCount} 个，失败 ${targetPanels.length - successCount} 个`);
        } else {
            toastRef.current.error("图片生成全部失败");
        }
    }, [episodeId, skipConsistencyCheck, setPanels, setTaskLastUpdate, waitForTask]);

    // 2. Video Generation
    const generateVideos = useCallback(async (targetPanels: Panel[]) => {
        const videoModel = episode?.videoModel || 'volcengine-seedance';
        let successCount = 0;

        try {
            // Batch call: send all panel IDs at once
            const res = await fetch(`/api/episodes/${episodeId}/shots/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    panelIds: targetPanels.map(p => p.id),
                    model: videoModel,
                    skipInference: videoModel === 'local-ffmpeg'
                }),
            });

            if (res.ok) {
                const data = await res.json();

                // Track individual tasks if returned
                if (data.tasks && Array.isArray(data.tasks)) {
                    // Start waiting for all tasks in parallel
                    interface BatchTask { id: string; panelId: string; }
                    const promises = data.tasks.map(async (task: BatchTask) => {
                        try {
                            const taskId = task.id;
                            const result = await waitForTask(taskId);

                            if (result.status === "SUCCEEDED") {
                                setPanels(prev => prev.map(p => p.id === task.panelId ? { ...p, videoUrl: result.resultUrl ?? p.videoUrl } : p));
                                successCount++;
                            } else {
                                console.warn(`Video generation failed for panel ${task.panelId}: ${result.error}`);
                            }
                        } finally {
                            setBatchProgress(prev => ({ ...prev, current: prev.current + 1 }));
                        }
                    });

                    await Promise.all(promises);
                    if (successCount === targetPanels.length) {
                        toastRef.current.success(`全部 ${successCount} 个视频生成任务完成`);
                    } else if (successCount > 0) {
                        toastRef.current.warning(`视频生成完成：成功 ${successCount} 个，失败 ${targetPanels.length - successCount} 个`);
                    } else {
                        toastRef.current.error("视频生成全部失败");
                    }

                } else {
                    // Fallback for legacy behavior
                    if (data.batchId && setTaskLastUpdate) setTaskLastUpdate(Date.now());
                    toastRef.current.success(`已提交 ${targetPanels.length} 个视频生成任务，请在任务队列中查看进度`);
                }

            } else {
                const errorData = await res.json().catch(() => ({ error: "批量生成视频失败" }));
                toastRef.current.error(errorData.error || "批量生成视频失败");
            }
        } catch (error) {
            console.error("Failed to batch generate videos:", error);
            toastRef.current.error("批量生成视频时出现错误");
        }
    }, [episodeId, episode, setTaskLastUpdate, waitForTask, setPanels]);

    // 3. Audio Generation
    const generateAudio = useCallback(async (targetPanels: Panel[], mode: 'fill' | 'force') => {
        let successCount = 0;
        try {
            const res = await fetch(`/api/episodes/${episodeId}/audio/batch`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    panelIds: targetPanels.map(p => p.id),
                    skipExisting: mode === 'fill', // Skip existing only in 'fill' mode, force regenerate in 'force' mode
                }),
            });

            if (res.ok) {
                const data = await res.json();

                const skipped = data.skipped || 0;
                if (skipped > 0) {
                    toastRef.current.info(`已跳过 ${skipped} 个分镜（已有音频或无文本）`);
                    // Mark skipped as "done" in progress
                    setBatchProgress(prev => ({ ...prev, current: prev.current + skipped }));
                }

                if (data.tasks && Array.isArray(data.tasks)) {
                    interface AudioBatchTask { id: string; panelId: string; }
                    const promises = data.tasks.map(async (task: AudioBatchTask) => {
                        try {
                            const result = await waitForTask(task.id);
                            if (result.status === "SUCCEEDED") {
                                setPanels(prev => prev.map(p => p.id === task.panelId ? { ...p, audioUrl: result.resultUrl ?? p.audioUrl } : p));
                                successCount++;
                            }
                        } finally {
                            setBatchProgress(prev => ({ ...prev, current: prev.current + 1 }));
                        }
                    });
                    await Promise.all(promises);
                    if (successCount === data.tasks.length) {
                        toastRef.current.success(`全部 ${successCount} 个配音生成任务完成`);
                    } else if (successCount > 0) {
                        toastRef.current.warning(`配音生成完成：成功 ${successCount} 个，失败 ${data.tasks.length - successCount} 个`);
                    } else if (data.tasks.length > 0) {
                        toastRef.current.error("配音生成全部失败");
                    }

                } else {
                    // Fallback
                    if (data.batchId && setTaskLastUpdate) setTaskLastUpdate(Date.now());
                    toastRef.current.success(`已提交 ${data.queued || 0} 个配音生成任务，请在任务队列中查看进度`);
                }

            } else {
                const errorData = await res.json().catch(() => ({ error: "批量生成音频失败" }));
                toastRef.current.error(errorData.error || "批量生成音频失败");
            }
        } catch (error) {
            console.error("Failed to batch generate audio:", error);
            toastRef.current.error("批量生成音频时出现错误");
        }
    }, [episodeId, setTaskLastUpdate, waitForTask, setPanels]);

    // 4. SFX Generation
    const generateSfx = useCallback(async (targetPanels: Panel[]) => {
        let successCount = 0;
        try {
            // Call sound-design/generate endpoint
            const res = await fetch(`/api/episodes/${episodeId}/sound-design/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    panelIds: targetPanels.map(p => p.id),
                    generateBGM: false,
                    generateSFX: true,
                }),
            });

            if (res.ok) {
                const data = await res.json();

                if (data.tasks && Array.isArray(data.tasks)) {
                    interface SfxBatchTask { id: string; panelId: string; }
                    const promises = data.tasks.map(async (task: SfxBatchTask) => {
                        try {
                            const result = await waitForTask(task.id);
                            // SFX/BGM update might be complex (SoundDesignSpec), 
                            // we might usually rely on socket update, but here we can at least wait for completion.
                            // Since SFX/BGM might not update a single URL field on Panel, re-fetching or sync might be needed?
                            // Actually, the SoundDesignSpec is stored on Panel. 
                            // Let's assume for now we just wait for success.
                            if (result.status === "SUCCEEDED") successCount++;
                        } finally {
                            setBatchProgress(prev => ({ ...prev, current: prev.current + 1 }));
                        }
                    });
                    await Promise.all(promises);
                    if (successCount === data.tasks.length) {
                        toastRef.current.success(`全部 ${successCount} 个音效生成任务完成`);
                    } else if (successCount > 0) {
                        toastRef.current.warning(`音效生成完成：成功 ${successCount} 个，失败 ${data.tasks.length - successCount} 个`);
                    } else {
                        toastRef.current.error("音效生成全部失败");
                    }

                } else {
                    if (setTaskLastUpdate) setTaskLastUpdate(Date.now());
                    toastRef.current.success(`已提交 ${data.tasks?.length || 0} 个音效生成任务`);
                }

            } else {
                const errorData = await res.json().catch(() => ({ error: "批量生成音效失败" }));
                toastRef.current.error(errorData.error || "批量生成音效失败");
            }
        } catch (error) {
            console.error("Failed to batch generate sfx:", error);
            toastRef.current.error("批量生成音效时出现错误");
        }
    }, [episodeId, setTaskLastUpdate, waitForTask]);


    // --- Generate End Frames ---
    const generateEndFrames = useCallback(async (_targetPanels: Panel[]) => {
        let successCount = 0;
        try {
            // Call batch-end-frames endpoint
            const res = await fetch(`/api/episodes/${episodeId}/panels/batch-end-frames`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
            });

            if (res.ok) {
                const data = await res.json();

                if (data.taskIds && Array.isArray(data.taskIds)) {
                    const promises = data.taskIds.map(async (taskId: string) => {
                        try {
                            const result = await waitForTask(taskId);
                            if (result.status === "SUCCEEDED") successCount++;
                        } finally {
                            setBatchProgress(prev => ({ ...prev, current: prev.current + 1 }));
                        }
                    });
                    await Promise.all(promises);
                    if (successCount === data.taskIds.length) {
                        toastRef.current.success(`全部 ${successCount} 个结束帧生成任务完成`);
                    } else if (successCount > 0) {
                        toastRef.current.warning(`结束帧生成完成：成功 ${successCount} 个，失败 ${data.taskIds.length - successCount} 个`);
                    } else {
                        toastRef.current.error("结束帧生成全部失败");
                    }
                } else {
                    if (setTaskLastUpdate) setTaskLastUpdate(Date.now());
                    toastRef.current.success(`已提交 ${data.total || 0} 个结束帧生成任务`);
                }

            } else {
                const errorData = await res.json().catch(() => ({ error: "批量生成结束帧失败" }));
                toastRef.current.error(errorData.error || "批量生成结束帧失败");
            }
        } catch (error) {
            console.error("Failed to batch generate end frames:", error);
            toastRef.current.error("批量生成结束帧时出现错误");
        }
    }, [episodeId, setTaskLastUpdate, waitForTask]);


    // --- Main Entry Point ---

    const handleBatchGenerate = useCallback(async (type: 'image' | 'audio' | 'video' | 'sfx' | 'endframe', mode: 'fill' | 'force') => {
        let targetPanels: Panel[] = [];

        // Base scope
        const scope = (isBatchMode && selectedPanelIds.size > 0)
            ? panels.filter(p => selectedPanelIds.has(p.id))
            : panels;

        switch (type) {
            case 'image':
                if (mode === 'fill') {
                    // Fill: only generate for panels without image or rejected/failed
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
            case 'sfx':
                const sfxCandidates = scope.filter(p => p.imageUrl);
                targetPanels = sfxCandidates;
                break;
            case 'endframe':
                // End frames: must have useEndFrame=true and imageUrl (start frame)
                const endframeCandidates = scope.filter(p => p.useEndFrame && p.imageUrl);
                if (mode === 'fill') {
                    targetPanels = endframeCandidates.filter(p => !p.endImageUrl);
                } else {
                    targetPanels = endframeCandidates;
                }
                break;
        }

        const typeNames: Record<string, string> = {
            image: "图片",
            audio: "配音",
            video: "视频",
            sfx: "音效",
            endframe: "结束帧"
        };

        if (targetPanels.length === 0) {
            const actionName = mode === 'fill' ? "生成" : "重新生成";
            toastRef.current.warning(`没有可${actionName}${typeNames[type]}的分镜`);
            return;
        }

        // Set state for batch operation
        setIsBatchOperating(true);
        const progressType = typeNames[type] || "";

        setBatchProgress({ current: 0, total: targetPanels.length, type: progressType, currentPanelOrder: 0 });

        toastRef.current.info(`开始${mode === 'fill' ? "" : "重新"}生成 ${targetPanels.length} 个分镜${typeNames[type]}...`);

        // Execute specific handler
        switch (type) {
            case 'image':
                await generateImages(targetPanels);
                break;
            case 'video':
                await generateVideos(targetPanels);
                break;
            case 'audio':
                await generateAudio(targetPanels, mode);
                break;
            case 'sfx':
                await generateSfx(targetPanels);
                break;
            case 'endframe':
                await generateEndFrames(targetPanels);
                break;
        }

        // Cleanup
        setIsBatchOperating(false);
        setBatchProgress({ current: 0, total: 0, type: "", currentPanelOrder: 0 });

    }, [isBatchMode, selectedPanelIds, panels, generateImages, generateVideos, generateAudio, generateSfx, generateEndFrames]);

    return {
        // State
        selectedPanelIds,
        setSelectedPanelIds,
        isBatchMode,
        setIsBatchMode,
        isBatchOperating,
        batchProgress,
        setBatchProgress,
        skipConsistencyCheck,

        // Handlers
        toggleBatchMode,
        toggleSelectAll,
        handleBatchGenerate,
        handleTaskUpdate, // For WebSocket integration
    };
}
