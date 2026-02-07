import { useState, useCallback, useRef, useEffect } from "react";
import type { Episode, EpisodeVideoGenerationConfig, Panel, SoundDesignSpec } from "@/types/episode";
import type { PanelKeyframe } from "@/types/keyframes";
import { parseSoundDesignSpec, serializeSoundDesignSpec, getBgmMoodFromPanel, getBPMRangeForMood } from "@/lib/audio/soundDesign";
import type { VideoDirectorConfig } from "@/components/episode/SmartVideoConfigDialog";

import { createKeyframeId, normalizePanelKeyframes, parsePanelKeyframes, serializePanelKeyframes } from "@/lib/panels/keyframes";
import { parseShotTimelinePlan } from "./useShotTimelineStateSync";

type SetEpisode = React.Dispatch<React.SetStateAction<Episode | null>>;

export type AudioSegmentStrategy =
    | "auto"
    | "single"
    | {
        mode: "fixed";
        count: number;
    };

export interface VideoConfig {
    duration: number;
    cameraMotion: string;
    transitionType: string;
    bgmMood: string;
    endImage?: string | null;
    enableModelAudio?: boolean;
    durationLocked?: boolean;
    actualDuration?: number;
    targetDuration: number | null;
    characterId?: string;
}

export interface AnalysisTaskUpdate {
    type: string;
    status: string;
    metadata?: unknown;
    error?: string | null;
}

interface UseVideoConfigProps {
    episodeId: string;
    episode: Episode | null;
    panels: Panel[];
    setPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    setOriginalPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    setEpisode: SetEpisode;
    selectedPanel: Panel | undefined;
    toast: { success: (msg: string) => void; error: (msg: string) => void; info: (msg: string) => void; warning: (msg: string) => void };
    setTaskLastUpdate: React.Dispatch<React.SetStateAction<number>>;
}

/**
 * Internal hook: manage Shot Timeline generation state and handlers
 * - Encapsulates plan / grid generation, saved-data syncing, and panel updates
 */
function useShotTimelineControls({
    episodeId,
    episode,
    selectedPanel,
    setPanels,
    toastRef,
    setTaskLastUpdate,
}: {
    episodeId: string;
    episode: Episode | null;
    selectedPanel: Panel | undefined;
    setPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    toastRef: React.MutableRefObject<{
        success: (msg: string) => void;
        error: (msg: string) => void;
        info: (msg: string) => void;
        warning: (msg: string) => void;
    }>;
    setTaskLastUpdate: React.Dispatch<React.SetStateAction<number>>;
}) {
    const [isGeneratingShotTimelinePlan, setIsGeneratingShotTimelinePlan] = useState(false);
    const [isGeneratingShotTimelineGrid, setIsGeneratingShotTimelineGrid] = useState(false);
    const [shotTimelinePlan, setShotTimelinePlan] = useState<unknown>(null);
    const [shotTimelineGridImage, setShotTimelineGridImage] = useState<string | null>(null);

    // Load saved shot timeline data when panel changes
    // Use selectedPanel?.id as dependency to ensure proper sync when switching panels
    // This handles cases where panel object reference changes but ID stays the same (data refresh)
    useEffect(() => {
        if (!selectedPanel) {
            // Clear state when no panel is selected
            setShotTimelineGridImage(null);
            setShotTimelinePlan(null);
            return;
        }

        // Sync grid image from panel
        if (selectedPanel.shotTimelineGridImageUrl) {
            setShotTimelineGridImage(selectedPanel.shotTimelineGridImageUrl);
        } else {
            // Clear grid image when switching to a panel without one
            setShotTimelineGridImage(null);
        }

        // Sync plan from panel
        const parsedPlan = parseShotTimelinePlan(selectedPanel.shotTimelinePlanJson);
        setShotTimelinePlan(parsedPlan);
    }, [selectedPanel]);

    const handleGenerateShotTimelinePlan = useCallback(
        async (
            options: { saveToPanel?: boolean; dryRun?: boolean } = {}
        ): Promise<{
            plan: unknown;
            formattedTimeline: string | null;
            gridImageUrl?: string | null;
            saved?: boolean;
            savedPlan?: boolean;
            savedGrid?: boolean;
            dryRunResult?: unknown;
        }> => {
            if (!selectedPanel) {
                toastRef.current.warning("请先选择一个分镜");
                throw new Error("请先选择一个分镜");
            }

            const { saveToPanel = false, dryRun = false } = options;

            setIsGeneratingShotTimelinePlan(true);
            try {
                if (!dryRun) {
                    toastRef.current.info("正在生成镜头时间轴...");
                }

                const res = await fetch(
                    `/api/episodes/${episodeId}/panels/${selectedPanel.id}/shot-timeline`,
                    {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            generatePlan: true,
                            generateGrid: false,
                            savePlan: saveToPanel,
                            saveGrid: false,
                            dryRun,
                        }),
                    }
                );

                if (!res.ok) {
                    const errorData = await res.json().catch(() => ({}));
                    throw new Error(errorData.error || "生成失败");
                }

                const data = await res.json();

                // If dry run, check for dryRunResult first (mock plan with { prompt, model, config, inputs })
                if (dryRun) {
                    if (data.dryRunResult) {
                        return {
                            plan: null,
                            formattedTimeline: null,
                            dryRunResult: data.dryRunResult
                        };
                    }
                    // Fallback: if dryRun was requested but dryRunResult is missing, 
                    // check if plan exists but lacks phaseCount (indicating it's a mock plan)
                    if (data.plan && typeof data.plan.phaseCount === 'undefined') {
                        return {
                            plan: null,
                            formattedTimeline: null,
                            dryRunResult: data.plan
                        };
                    }
                }

                const { plan, formattedTimeline, gridImageUrl, saved, savedPlan, savedGrid } = data;

                // Only set plan if it's a real plan (has phaseCount), not a mock plan
                if (plan && typeof plan.phaseCount === 'number') {
                    setShotTimelinePlan(plan);
                }

                if (savedPlan || saved) {
                    toastRef.current.success(`镜头时间轴生成并保存成功（${plan?.phaseCount || 0} 个阶段）`);
                    // Refresh panel data
                    const panelRes = await fetch(
                        `/api/episodes/${episodeId}/panels/${selectedPanel.id}`
                    );
                    if (panelRes.ok) {
                        const updatedPanel = await panelRes.json();
                        setPanels((prev) =>
                            prev.map((p) => (p.id === selectedPanel.id ? updatedPanel : p))
                        );
                    }
                } else {
                    toastRef.current.success(`镜头时间轴生成成功（${plan?.phaseCount || 0} 个阶段）`);
                }

                return { plan, formattedTimeline, gridImageUrl, saved, savedPlan, savedGrid };
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "生成失败";
                toastRef.current.error(`生成失败：${errorMessage}`);
                throw error;
            } finally {
                setIsGeneratingShotTimelinePlan(false);
            }
        },
        [episodeId, selectedPanel, setPanels, toastRef]
    );

    const handleGenerateShotTimelineGrid = useCallback(
        async (
            options: { saveToPanel?: boolean; regeneratePlan?: boolean; dryRun?: boolean; prependBlackFrame?: boolean } = {}
        ): Promise<{
            plan: unknown;
            formattedTimeline: string | null;
            gridImageUrl?: string | null;
            saved?: boolean;
            savedPlan?: boolean;
            savedGrid?: boolean;
            dryRunResult?: unknown;
        }> => {
            if (!selectedPanel) {
                toastRef.current.warning("请先选择一个分镜");
                throw new Error("请先选择一个分镜");
            }

            const { saveToPanel = false, regeneratePlan = false, dryRun = false, prependBlackFrame } = options;
            // Use episode default (true) if prependBlackFrame is not explicitly provided
            const effectivePrependBlackFrame = prependBlackFrame ?? episode?.prependBlackFrame ?? true;

            // 如果不需要重新生成时间轴，检查是否已有时间轴
            if (!regeneratePlan) {
                const hasPlanInMemory = !!shotTimelinePlan;
                const hasSavedPlan = !!selectedPanel.shotTimelinePlanJson;

                if (!hasPlanInMemory && !hasSavedPlan) {
                    toastRef.current.warning("请先生成镜头时间轴，再生成网格图");
                    throw new Error("NO_SHOT_TIMELINE_PLAN");
                }
            }

            // 起始帧不再是强制要求
            // if (!selectedPanel.imageUrl) { ... }

            setIsGeneratingShotTimelineGrid(true);
            try {
                if (dryRun) {
                    toastRef.current.info("正在获取 Grid 生成预览...");
                } else if (regeneratePlan) {
                    toastRef.current.info("正在重新生成时间轴和网格图...");
                } else {
                    toastRef.current.info("正在生成镜头时间轴网格图...");
                }

                const res = await fetch(
                    `/api/episodes/${episodeId}/panels/${selectedPanel.id}/shot-timeline`,
                    {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            generatePlan: regeneratePlan,
                            generateGrid: true,
                            savePlan: regeneratePlan ? saveToPanel : false,
                            saveGrid: saveToPanel,
                            dryRun,
                            prependBlackFrame: effectivePrependBlackFrame,
                            asyncGrid: !dryRun && saveToPanel, // Use async mode when saving (not in dry run)
                        }),
                    }
                );

                if (!res.ok) {
                    const errorData = await res.json().catch(() => ({}));
                    throw new Error(errorData.error || "生成失败");
                }

                const data = await res.json();
                const { plan, formattedTimeline, gridImage, gridImageUrl, saved, savedPlan, savedGrid, dryRunResult } = data;

                if (dryRun) {
                    if (dryRunResult) {
                        toastRef.current.success("Grid 预览获取成功");
                        return { plan: null, formattedTimeline: null, dryRunResult };
                    }
                }

                // Handle async grid generation (taskId returned)
                if (gridImage?.taskId && !gridImage.imageData) {
                    toastRef.current.info("网格图生成任务已提交，请等待完成");
                    // Trigger task queue refresh
                    if (typeof setTaskLastUpdate === 'function') {
                        setTaskLastUpdate(Date.now());
                    }
                    // Early return with taskId info
                    return {
                        plan,
                        formattedTimeline,
                        gridImageUrl: null,
                        saved: false,
                        savedPlan: !!savedPlan,
                        savedGrid: false
                    };
                }

                if (plan) {
                    setShotTimelinePlan(plan);
                }

                if (gridImageUrl) {
                    setShotTimelineGridImage(gridImageUrl);
                }

                if (regeneratePlan) {
                    if (savedPlan && savedGrid) {
                        toastRef.current.success("时间轴和网格图生成并保存成功");
                    } else if (savedPlan || savedGrid) {
                        toastRef.current.success("生成并保存成功");
                    } else {
                        toastRef.current.success("时间轴和网格图生成成功");
                    }
                } else {
                    if (savedGrid || saved) {
                        toastRef.current.success("网格图生成并保存成功");
                    } else {
                        toastRef.current.success("网格图生成成功");
                    }
                }

                // Refresh panel data if saved
                if (savedPlan || savedGrid || saved) {
                    const panelRes = await fetch(
                        `/api/episodes/${episodeId}/panels/${selectedPanel.id}`
                    );
                    if (panelRes.ok) {
                        const updatedPanel = await panelRes.json();
                        setPanels((prev) =>
                            prev.map((p) => (p.id === selectedPanel.id ? updatedPanel : p))
                        );
                    }
                }

                return { plan, formattedTimeline, gridImageUrl, saved, savedPlan, savedGrid, dryRunResult };
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "生成失败";
                toastRef.current.error(`生成失败：${errorMessage}`);
                throw error;
            } finally {
                setIsGeneratingShotTimelineGrid(false);
            }
        },
        [episodeId, selectedPanel, setPanels, shotTimelinePlan, toastRef, episode, setTaskLastUpdate]
    );

    return {
        isGeneratingShotTimelinePlan,
        isGeneratingShotTimelineGrid,
        shotTimelinePlan,
        shotTimelineGridImage,
        handleGenerateShotTimelinePlan,
        handleGenerateShotTimelineGrid,
        setShotTimelinePlan,
        setShotTimelineGridImage,
    };
}

/**
 * Internal hook: manage keyframe & start-frame related operations
 */
function useKeyframeControls({
    episodeId,
    selectedPanel,
    setPanels,
    toastRef,
    setTaskLastUpdate,
}: {
    episodeId: string;
    selectedPanel: Panel | undefined;
    setPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
    toastRef: React.MutableRefObject<{
        success: (msg: string) => void;
        error: (msg: string) => void;
        info: (msg: string) => void;
        warning: (msg: string) => void;
    }>;
    setTaskLastUpdate: React.Dispatch<React.SetStateAction<number>>;
}) {
    const [isGeneratingKeyframe, setIsGeneratingKeyframe] = useState(false);

    const handleKeyframesChange = useCallback(async (frames: PanelKeyframe[]) => {
        if (!selectedPanel) return;
        const duration = selectedPanel.targetVideoDuration ?? selectedPanel.videoDuration ?? 10;
        const normalized = normalizePanelKeyframes(frames, duration);
        const serialized = serializePanelKeyframes(normalized);

        setPanels(prev => prev.map(p =>
            p.id === selectedPanel.id
                ? { ...p, keyframes: serialized }
                : p
        ));

        try {
            const res = await fetch(`/api/episodes/${episodeId}/panels/${selectedPanel.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ keyframes: serialized }),
            });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || "更新失败");
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "更新失败";
            toastRef.current.error(`更新失败：${errorMessage}`);
        }
    }, [episodeId, selectedPanel, setPanels, toastRef]);

    const upsertGeneratedKeyframe = useCallback((imageUrl: string, options: { timeRatio: number; timeSec?: number; keyframeId?: string; action?: string }) => {
        if (!selectedPanel) return;
        const duration = selectedPanel.targetVideoDuration ?? selectedPanel.videoDuration ?? 10;
        const ratio = typeof options.timeRatio === "number" ? options.timeRatio : 1;
        const existing = parsePanelKeyframes(selectedPanel.keyframes);
        const nextFrames = [...existing];
        const id = options.keyframeId || createKeyframeId();
        const existingIndex = options.keyframeId
            ? nextFrames.findIndex(frame => frame.id === options.keyframeId)
            : nextFrames.findIndex(frame => Math.abs(frame.timeRatio - ratio) < 0.001);
        const nextFrame: PanelKeyframe = {
            id,
            timeRatio: ratio,
            timeSec: options.timeSec ?? Number((ratio * duration).toFixed(2)),
            imageUrl,
            action: options.action,
        };
        if (existingIndex >= 0) {
            nextFrames[existingIndex] = { ...nextFrames[existingIndex], ...nextFrame };
        } else {
            nextFrames.push(nextFrame);
        }
        const normalized = normalizePanelKeyframes(nextFrames, duration);
        const serialized = serializePanelKeyframes(normalized);
        setPanels(prev => prev.map(p =>
            p.id === selectedPanel.id
                ? { ...p, keyframes: serialized }
                : p
        ));
    }, [selectedPanel, setPanels]);

    const handleGenerateKeyframe = useCallback(async (options: { timeRatio?: number; timeSec?: number; keyframeId?: string; action?: string } = {}) => {
        if (!selectedPanel?.imageUrl) {
            toastRef.current.error("请先生成分镜图片");
            return;
        }

        const duration = selectedPanel.targetVideoDuration ?? selectedPanel.videoDuration ?? 10;
        const rawRatio = typeof options.timeRatio === "number"
            ? options.timeRatio
            : (typeof options.timeSec === "number" ? options.timeSec / duration : 1);
        const timeRatio = Math.min(1, Math.max(0, rawRatio));
        const timeSec = typeof options.timeSec === "number" ? options.timeSec : undefined;

        setIsGeneratingKeyframe(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/panels/${selectedPanel.id}/end-frame`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    timeRatio,
                    timeSec,
                    paramSource: "end-frame-route",
                    action: options.action,
                    keyframeId: options.keyframeId,
                }),
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || "生成失败");
            }

            const data = await res.json();

            if (data.taskId) {
                toastRef.current.info("关键帧生成任务已提交");
                setTaskLastUpdate(Date.now());
            } else if (data.imageUrl) {
                upsertGeneratedKeyframe(data.imageUrl, { timeRatio, timeSec, keyframeId: options.keyframeId, action: options.action });
                toastRef.current.success("关键帧生成成功");
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "生成失败";
            toastRef.current.error(`生成失败：${errorMessage}`);
        } finally {
            setIsGeneratingKeyframe(false);
        }
    }, [episodeId, selectedPanel, setTaskLastUpdate, toastRef, upsertGeneratedKeyframe]);

    const handleStartFrameChange = useCallback(async (url: string | null) => {
        if (!selectedPanel) return;

        setPanels(prev => prev.map(p =>
            p.id === selectedPanel.id
                ? { ...p, imageUrl: url }
                : p
        ));

        try {
            const res = await fetch(`/api/episodes/${episodeId}/panels/${selectedPanel.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ imageUrl: url }),
            });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || "更新失败");
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "更新失败";
            toastRef.current.error(`更新失败：${errorMessage}`);
        }
    }, [episodeId, selectedPanel, setPanels, toastRef]);

    return {
        isGeneratingKeyframe,
        handleKeyframesChange,
        handleGenerateKeyframe,
        handleStartFrameChange,
    };
}

export function useVideoConfig({
    episodeId,
    episode,
    panels,
    setPanels,
    setOriginalPanels,
    setEpisode,
    selectedPanel,
    toast,
    setTaskLastUpdate,
}: UseVideoConfigProps) {
    // State
    const [videoConfigs, setVideoConfigs] = useState<Map<string, VideoConfig>>(new Map());
    const [generatingVideoPanel, setGeneratingVideoPanel] = useState<string | null>(null);
    const [isAnalyzingVideo, setIsAnalyzingVideo] = useState(false);
    const [showVideoConfigDialog, setShowVideoConfigDialog] = useState(false);
    const [videoConfigsResult, setVideoConfigsResult] = useState<VideoDirectorConfig[]>([]);
    const [audioSegmentStrategy, setAudioSegmentStrategy] = useState<AudioSegmentStrategy>("auto");
    const [isApplyingVideoConfigs, setIsApplyingVideoConfigs] = useState(false);
    const [perceptionCompressionEnabled, setPerceptionCompressionEnabled] = useState(true);

    // Refs
    const toastRef = useRef(toast);
    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);
    // Initialize video configs from panels
    const initializeConfigs = useCallback((fetchedPanels: Panel[], episodeConfig?: EpisodeVideoGenerationConfig | null) => {
        const configs = new Map<string, VideoConfig>();
        fetchedPanels.forEach((p: Panel) => {
            const soundSpec = parseSoundDesignSpec(p.soundDesignSpec) || {};
            const bgmMood = getBgmMoodFromPanel(p) || "calm";

            // Check for explicit panel setting first, then episode default, then false
            const enableModelAudio = soundSpec.enableModelAudio !== undefined
                ? soundSpec.enableModelAudio
                : (episodeConfig?.enableModelAudio ?? false);

            // Parse character constraints with error handling
            let characterConstraints: Record<string, unknown> = {};
            try {
                if (p.characterConstraints) {
                    characterConstraints = JSON.parse(p.characterConstraints);
                }
            } catch (error) {
                // Ignore parse error - use empty object as fallback
                console.warn(`Failed to parse characterConstraints for panel ${p.id}:`, error);
            }

            configs.set(p.id, {
                duration: p.targetVideoDuration ?? 5,
                cameraMotion: p.cameraMotion || "static",
                transitionType: p.transitionType || "cut",
                bgmMood,

                enableModelAudio,
                durationLocked: p.durationLocked ?? false,
                actualDuration: p.videoDuration || undefined,
                targetDuration: p.targetVideoDuration ?? null,
                characterId: typeof characterConstraints.characterReferenceId === "string"
                    ? characterConstraints.characterReferenceId
                    : undefined,
            });
        });
        setVideoConfigs(configs);
    }, []);

    // Initialize configs when panels change
    useEffect(() => {
        if (panels.length > 0) {
            initializeConfigs(panels, episode?.videoGenerationConfig);
        }
    }, [panels, episode, initializeConfigs]);

    // Generate video for panel
    const handleGenerateVideo = useCallback(async (model: string = 'seedance-1-5-pro', targetPanel?: Panel) => {
        const panelToGenerate = targetPanel || selectedPanel;
        if (!panelToGenerate) return;

        setGeneratingVideoPanel(panelToGenerate.id);
        try {
            const modelLabel = model === 'local-ffmpeg' ? '动效视频' : '智能视频';
            toastRef.current.info(`开始生成${modelLabel}...`);

            const res = await fetch(`/api/episodes/${episodeId}/shots/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    panelId: panelToGenerate.id,
                    model,
                    skipInference: model === 'local-ffmpeg',
                }),
            });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || "生成视频失败");
            }
            const data = await res.json();

            // New API shape: tasks array indicates async processing
            const queuedTasks = Array.isArray(data.tasks) ? data.tasks : [];
            if (queuedTasks.length > 0) {
                const firstTaskId = queuedTasks[0]?.id || queuedTasks[0]?.taskId;
                const shortId = firstTaskId ? `(${String(firstTaskId).substring(0, 12)}...)` : "";
                toastRef.current.info(`智能视频生成任务已提交${shortId}`);
                setTaskLastUpdate(Date.now());
                return;
            }

            if (data.summary?.async) {
                const result = data.results?.[0];
                if (result?.taskId) {
                    toastRef.current.info(`智能视频生成任务已提交(${result.taskId.substring(0, 15)}...)`);
                    setTaskLastUpdate(Date.now());
                } else if (result?.success === false) {
                    throw new Error(result.error || "智能视频生成失败");
                }
            } else {
                const result = data.results?.[0];
                if (result?.videoUrl) {
                    setPanels((prev) => prev.map((p) => (p.id === panelToGenerate.id ? { ...p, videoUrl: result.videoUrl, videoModel: model } : p)));
                    toastRef.current.success(`${modelLabel} 生成成功`);
                    setTaskLastUpdate(Date.now());
                } else if (result?.success === false) {
                    throw new Error(result.error || "视频生成失败");
                }
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "视频生成过程中出现错误";
            toastRef.current.error(errorMessage);
        } finally {
            setGeneratingVideoPanel(null);
        }
    }, [selectedPanel, episodeId, setPanels, setTaskLastUpdate]);

    // Helper to update sound design spec
    const updateSoundDesign = useCallback(async (updater: (prev: SoundDesignSpec) => SoundDesignSpec) => {
        if (!selectedPanel) return;

        const currentSpec = parseSoundDesignSpec(selectedPanel.soundDesignSpec) || {};
        const updatedSpec = updater(currentSpec);
        const serialized = serializeSoundDesignSpec(updatedSpec);

        // Optimistic update
        setVideoConfigs((prev) => {
            const newConfigs = new Map(prev);
            const current = newConfigs.get(selectedPanel.id) || {
                duration: selectedPanel.targetVideoDuration ?? 5,
                cameraMotion: selectedPanel.cameraMotion || "static",
                transitionType: selectedPanel.transitionType || "cut",
                bgmMood: getBgmMoodFromPanel(selectedPanel) || "calm",

                enableModelAudio: currentSpec.enableModelAudio ?? false,
                actualDuration: selectedPanel.videoDuration || undefined,
                targetDuration: selectedPanel.targetVideoDuration ?? null,
            };
            newConfigs.set(selectedPanel.id, {
                ...current,
                bgmMood: updatedSpec.bgm?.mood || current.bgmMood,
                enableModelAudio: updatedSpec.enableModelAudio !== undefined ? updatedSpec.enableModelAudio : current.enableModelAudio
            });
            return newConfigs;
        });

        try {
            const res = await fetch(`/api/episodes/${episodeId}/panels/${selectedPanel.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ soundDesignSpec: serialized }),
            });
            if (!res.ok) throw new Error("Failed to save sound design");

            // Refetch panel to ensure consistency
            const panelRes = await fetch(`/api/episodes/${episodeId}/panels/${selectedPanel.id}`);
            if (panelRes.ok) {
                const updatedPanel = await panelRes.json();
                setPanels((prev) => prev.map((p) => (p.id === selectedPanel.id ? updatedPanel : p)));
            }
        } catch (error) {
            console.error("Failed to save sound design:", error);
            toastRef.current.error("保存失败");
            // Revert optimistic update (optional, but good practice - simplified here for brevity)
        }
    }, [selectedPanel, episodeId, setPanels]);

    // Handle video config change
    const handleVideoConfigChange = useCallback(async (field: string, value: string | number | boolean) => {
        if (!selectedPanel) return;

        // Handle bgmMood specially
        if (field === "bgmMood") {
            await updateSoundDesign((currentSpec) => {
                const mood = value as string;
                return {
                    ...currentSpec,
                    bgm: {
                        ...currentSpec.bgm,
                        mood,
                        bpmRange: currentSpec.bgm?.bpmRange || getBPMRangeForMood(mood),
                        entryPoint: currentSpec.bgm?.entryPoint ?? 0,
                        climaxPoint: currentSpec.bgm?.climaxPoint ?? (selectedPanel.targetVideoDuration ?? selectedPanel.videoDuration ?? 5) * 0.6,
                        fadeIn: currentSpec.bgm?.fadeIn ?? true,
                        fadeOut: currentSpec.bgm?.fadeOut ?? false,
                    },
                };
            });
            return;
        }

        // Handle enableModelAudio specially
        if (field === "enableModelAudio") {
            await updateSoundDesign((currentSpec) => ({
                ...currentSpec,
                enableModelAudio: value as boolean,
            }));
            return;
        }

        // Handle characterId specially (persisted in characterConstraints)
        if (field === "characterId") {
            const characterId = value as string;

            // Update local state and optimistically update panel
            setVideoConfigs((prev) => {
                const newConfigs = new Map(prev);
                const current = newConfigs.get(selectedPanel.id) || {
                    duration: selectedPanel.targetVideoDuration ?? 5,
                    cameraMotion: selectedPanel.cameraMotion || "static",
                    transitionType: selectedPanel.transitionType || "cut",
                    bgmMood: getBgmMoodFromPanel(selectedPanel) || "calm",

                    enableModelAudio: false,
                    actualDuration: selectedPanel.videoDuration || undefined,
                    targetDuration: selectedPanel.targetVideoDuration ?? null,
                };
                newConfigs.set(selectedPanel.id, { ...current, characterId });
                return newConfigs;
            });

            // Parse existing constraints
            let constraints: Record<string, unknown> = {};
            try {
                if (selectedPanel.characterConstraints) {
                    constraints = JSON.parse(selectedPanel.characterConstraints);
                }
            } catch {
                // Ignore parse error
            }

            // Update constraints
            if (characterId) {
                constraints.characterReferenceId = characterId;
            } else {
                delete constraints.characterReferenceId;
            }

            const constraintsJson = JSON.stringify(constraints);

            // Optimistic update
            setPanels((prev) => prev.map((p) => {
                if (p.id === selectedPanel.id) {
                    return { ...p, characterConstraints: constraintsJson };
                }
                return p;
            }));

            // Save to DB
            try {
                const res = await fetch(`/api/episodes/${episodeId}/panels/${selectedPanel.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ characterConstraints: constraintsJson }),
                });
                if (!res.ok) {
                    console.error("Failed to save character reference");
                    toastRef.current.error("保存角色参考失败");
                }
            } catch (error) {
                console.error("Failed to save character reference:", error);
                toastRef.current.error("保存角色参考失败");
            }
            return;
        }

        // Update local state
        setVideoConfigs((prev) => {
            const newConfigs = new Map(prev);
            const current = newConfigs.get(selectedPanel.id) || {
                duration: selectedPanel.targetVideoDuration ?? 5,
                cameraMotion: selectedPanel.cameraMotion || "static",
                transitionType: selectedPanel.transitionType || "cut",
                bgmMood: getBgmMoodFromPanel(selectedPanel) || "calm",

                enableModelAudio: false,
                actualDuration: selectedPanel.videoDuration || undefined,
                targetDuration: selectedPanel.targetVideoDuration ?? null,
            };

            // When updating targetDuration or duration, keep both fields in sync
            // since they both represent the same underlying value (targetVideoDuration in DB)
            // and audio components rely on the duration field
            const updates: Partial<VideoConfig> = { [field]: value };
            if (field === "targetDuration" || field === "duration") {
                updates.duration = value as number;
                updates.targetDuration = value as number | null;
            }

            newConfigs.set(selectedPanel.id, { ...current, ...updates });
            return newConfigs;
        });

        // Map field name to database column name
        const getDbFieldName = (f: string) =>
            f === "duration" || f === "targetDuration" ? "targetVideoDuration" : f;

        const dbFieldName = getDbFieldName(field);

        // Optimistically update panels state
        setPanels((prev) => prev.map((p) => {
            if (p.id === selectedPanel.id) {
                return { ...p, [dbFieldName]: value };
            }
            return p;
        }));

        // Save to database
        try {
            const res = await fetch(`/api/episodes/${episodeId}/panels/${selectedPanel.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ [dbFieldName]: value }),
            });
            if (!res.ok) {
                console.error("Failed to save video config");
            }
        } catch (error) {
            console.error("Failed to save video config:", error);
        }
    }, [selectedPanel, episodeId, setPanels, updateSoundDesign]);

    // Smart video adjust
    const handleSmartVideoAdjust = useCallback(async (scope: "all" | "video" | "audio" = "all") => {
        if (panels.length === 0) {
            toastRef.current.warning("没有可分析的分镜");
            return;
        }

        setIsAnalyzingVideo(true);
        try {
            const target = scope === "audio" ? "audio_director" : "video_director";
            const segmentStrategy =
                target === "audio_director"
                    ? audioSegmentStrategy
                    : undefined;
            const res = await fetch(`/api/episodes/${episodeId}/video/analyze`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    target,
                    scope: target === "video_director" ? scope : "audio",
                    segmentStrategy,
                    perceptionImage: { enabled: perceptionCompressionEnabled },
                }),
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || "分析失败");
            }

            const data = await res.json();

            // If we got a taskId, it means the task is running asynchronously
            if (data.taskId) {
                toastRef.current.info(target === "audio_director" ? "智能配乐任务已提交，请稍候..." : "智能分析任务已提交，请稍候...");
                setTaskLastUpdate(Date.now());
                // We keep isAnalyzingVideo true until the task completes
            } else if (data.configs) {
                // Fallback for synchronous results (if any)
                setVideoConfigsResult(data.configs || []);
                setShowVideoConfigDialog(true);
                toastRef.current.success(`已分析 ${data.configs?.length || 0} 个分镜的视频参数`);
                setIsAnalyzingVideo(false);
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "分析失败";
            toastRef.current.error(`智能调整失败：${errorMessage}`);
            setIsAnalyzingVideo(false);
        }
    }, [audioSegmentStrategy, panels.length, episodeId, perceptionCompressionEnabled, setTaskLastUpdate]);

    // Handle analysis completion (called by external task queue listener)
    const handleAnalysisComplete = useCallback(async (task: AnalysisTaskUpdate) => {
        if (task.type === 'AI_ANALYSIS' && task.status === 'SUCCEEDED') {
            setIsAnalyzingVideo(false);
            try {
                const metadata = typeof task.metadata === 'string' ? JSON.parse(task.metadata) : task.metadata;
                if (metadata?.target === "audio_director") {
                    toastRef.current.success("智能配乐分析完成");
                    const episodeRes = await fetch(`/api/episodes/${episodeId}`);
                    if (episodeRes.ok) {
                        const episodeData = await episodeRes.json();
                        setEpisode(episodeData);
                        setPanels(episodeData.panels || []);
                        setOriginalPanels(JSON.parse(JSON.stringify(episodeData.panels || [])));
                        initializeConfigs(episodeData.panels);
                    }
                    return;
                }
                if (metadata?.configs) {
                    setVideoConfigsResult(metadata.configs);
                    setShowVideoConfigDialog(true);
                    toastRef.current.success("智能分析完成");
                } else {
                    console.warn("Analysis completed but no configs found in metadata", metadata);
                    toastRef.current.warning("无法查看详情：分析结果为空或已过期");
                }
            } catch (e) {
                console.error("Failed to parse analysis results", e);
                toastRef.current.error("解析分析结果失败");
            }
        } else if (task.type === 'AI_ANALYSIS' && task.status === 'FAILED') {
            setIsAnalyzingVideo(false);
            toastRef.current.error(`智能分析失败：${task.error || '未知错误'}`);
        }
    }, [episodeId, setEpisode, setPanels, setOriginalPanels, initializeConfigs]);

    // Apply video configs
    const handleApplyVideoConfigs = useCallback(async (selectedPanelIds: Set<string>) => {
        if (selectedPanelIds.size === 0) {
            toastRef.current.warning("请至少选择一个分镜");
            return;
        }

        setIsApplyingVideoConfigs(true);
        try {
            const configsToApply = videoConfigsResult.filter(c => selectedPanelIds.has(c.panelId));

            const res = await fetch(`/api/episodes/${episodeId}/video/analyze`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ configs: configsToApply }),
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || "应用失败");
            }

            // Refresh episode data
            const episodeRes = await fetch(`/api/episodes/${episodeId}`);
            if (episodeRes.ok) {
                const episodeData = await episodeRes.json();
                setEpisode(episodeData);
                setPanels(episodeData.panels || []);
                setOriginalPanels(JSON.parse(JSON.stringify(episodeData.panels || [])));
                initializeConfigs(episodeData.panels);
            }

            setShowVideoConfigDialog(false);
            toastRef.current.success(`已应用 ${configsToApply.length} 个分镜的视频参数和声音设计`);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "应用失败";
            toastRef.current.error(`应用失败：${errorMessage}`);
        } finally {
            setIsApplyingVideoConfigs(false);
        }
    }, [videoConfigsResult, episodeId, setEpisode, setPanels, setOriginalPanels, initializeConfigs]);

    // Shot Timeline & Keyframe controls (extracted to internal hooks)
    const {
        isGeneratingShotTimelinePlan,
        isGeneratingShotTimelineGrid,
        shotTimelinePlan,
        shotTimelineGridImage,
        handleGenerateShotTimelinePlan,
        handleGenerateShotTimelineGrid,
    } = useShotTimelineControls({
        episodeId,
        episode,
        selectedPanel,
        setPanels,
        toastRef,
        setTaskLastUpdate,
    });

    const {
        // Currently we only expose keyframe + start-frame handlers;
        // isGeneratingKeyframe / handleGenerateKeyframe are kept internal.
        handleKeyframesChange,
        handleStartFrameChange,
    } = useKeyframeControls({
        episodeId,
        selectedPanel,
        setPanels,
        toastRef,
        setTaskLastUpdate,
    });

    return {
        // State
        videoConfigs,
        generatingVideoPanel,
        isAnalyzingVideo,
        showVideoConfigDialog,
        setShowVideoConfigDialog,
        videoConfigsResult,
        isApplyingVideoConfigs,
        isGeneratingShotTimelinePlan,
        isGeneratingShotTimelineGrid,
        shotTimelinePlan,
        shotTimelineGridImage,
        audioSegmentStrategy,
        setAudioSegmentStrategy,
        perceptionCompressionEnabled,
        setPerceptionCompressionEnabled,

        // Methods
        initializeConfigs,
        handleGenerateVideo,
        handleGenerateShotTimelinePlan,
        handleGenerateShotTimelineGrid,
        handleStartFrameChange,
        handleKeyframesChange, // Still needed for PanelTimelineSection
        handleVideoConfigChange,
        handleSmartVideoAdjust,
        handleApplyVideoConfigs,
        handleAnalysisComplete,
    };
}
