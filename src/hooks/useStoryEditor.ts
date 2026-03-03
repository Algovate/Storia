import { useState, useCallback, useEffect, useRef } from "react";
import { useToast } from "@/components/ui";
import { useDebounce } from "@/hooks/useDebounce";
import type { Character, Scene } from "@/types/episode";
import { useAsyncTaskWaiter } from "@/hooks/useAsyncTaskWaiter";
import { useSocket } from "@/hooks/useSocket";
import type { TaskUpdatePayload } from "@/types/socket";
import { useScriptDetailLevel } from "@/hooks/useScriptDetailLevel";
import type { ScriptResult } from "@/types/script";
import type { StoryGenerationTaskMetadata, StoryParsingTaskMetadata } from "@/types/task";
import type { ReferenceStatus } from "@/types/reference";
import { getUserFriendlyErrorMessage } from "@/lib/utils/errorMessages";
import { apiPatch, apiPost, apiGet } from "@/lib/utils/apiClient";

const PARSE_POLL_INTERVAL_MS = 4000;

/** Map backend progress message to user-friendly step label */
function mapParseStepMessage(message: string | undefined): string {
    if (!message || !message.trim()) return "正在处理…";
    const m = message.trim();
    if (m === "初始化") return "正在初始化…";
    if (m === "获取系列上下文") return "正在加载系列设定…";
    if (m === "生成剧本") return "正在生成剧本…";
    if (m === "解析故事") return "正在解析故事与分镜…";
    if (m.startsWith("扩展首帧描述") || m.startsWith("完成首帧描述扩展")) return "正在细化首帧描述…";
    if (m.includes("保存") || m.includes("写入")) return "正在保存…";
    if (m === "完成") return "即将完成…";
    return "正在处理…";
}

interface ParseSuccessData {
    characters?: Character[];
    story?: {
        scenes?: Scene[];
    };
    sceneCount?: number;
    panelCount?: number;
    // New assets for promotion to series
    newCharacters?: { id: string; name: string; description?: string | null }[];
    newScenes?: { id: string; name: string; setting?: string | null }[];
    script?: ScriptResult;
    // Reference image status (optional, added after parsing)
    referenceStatus?: ReferenceStatus;
}

type ParseStoryResponse = ParseSuccessData & { taskId?: string };

interface UseStoryEditorOptions {
    episodeId: string;
    initialText?: string;
    initialVideoMode?: "dialogue" | "narrative";
    initialScript?: ScriptResult | null;
    onParseSuccess?: (data: ParseSuccessData) => void;
}

export function useStoryEditor({
    episodeId,
    initialText = "",
    initialVideoMode = "narrative",
    initialScript = null,
    onParseSuccess
}: UseStoryEditorOptions) {
    // All custom hooks first
    const toast = useToast();
    const { detailLevel, setDetailLevel } = useScriptDetailLevel(episodeId);
    const { waitForTask } = useAsyncTaskWaiter<TaskUpdatePayload>({
        episodeId,
        resolveResult: (payload) => payload,
    });
    const parseTaskIdRef = useRef<string | null>(null);
    const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const pendingVideoModeRef = useRef<"dialogue" | "narrative" | null>(null);
    const videoModeRequestSeqRef = useRef(0);

    const handleParseProgressUpdate = useCallback((payload: TaskUpdatePayload) => {
        if (parseTaskIdRef.current !== payload.taskId) return;
        if (payload.status !== "RUNNING") return;
        const pct = typeof payload.progress === "number" ? Math.min(100, Math.max(0, payload.progress)) : 0;
        const meta = payload.metadata as { message?: string } | undefined;
        const msg = typeof meta?.message === "string" ? meta.message : undefined;
        setParseProgress(pct);
        setParseStep(mapParseStepMessage(msg));
    }, []);

    const { isConnected } = useSocket({
        episodeId,
        enabled: true,
        onTaskUpdate: handleParseProgressUpdate,
    });

    // All state declarations grouped together
    const [storyText, setStoryText] = useState(initialText);
    const [hasReachedRecommendedLength, setHasReachedRecommendedLength] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [lastSavedText, setLastSavedText] = useState(initialText);
    const [isParsing, setIsParsing] = useState(false);
    const [parseProgress, setParseProgress] = useState(0);
    const [parseStep, setParseStep] = useState("");
    const [isPreviewMode, setIsPreviewMode] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isSmartAssistantOpen, setIsSmartAssistantOpen] = useState(false);
    const [smartPrompt, setSmartPrompt] = useState("");
    const [isGeneratingStory, setIsGeneratingStory] = useState(false);
    const [scriptPreview, setScriptPreview] = useState<ScriptResult | null>(initialScript);
    const [selectedGenre, setSelectedGenre] = useState<string | null>(null);
    const [selectedLength, setSelectedLength] = useState("standard");
    const [videoMode, setVideoModeState] = useState<"dialogue" | "narrative">(initialVideoMode);

    // Derived state
    const isDirty = storyText !== lastSavedText;
    const debouncedStoryText = useDebounce(storyText, 2000);

    // Update story text when initialText changes
    useEffect(() => {
        if (initialText) {
            setStoryText(initialText);
            setLastSavedText(initialText);
        }
    }, [initialText]);

    useEffect(() => {
        const pendingMode = pendingVideoModeRef.current;

        // Ignore stale parent values while an optimistic mode update is pending.
        if (pendingMode && initialVideoMode !== pendingMode) {
            return;
        }

        if (pendingMode === initialVideoMode) {
            pendingVideoModeRef.current = null;
        }

        setVideoModeState((prev) => (prev === initialVideoMode ? prev : initialVideoMode));
    }, [initialVideoMode]);

    // Update script preview when initialScript changes
    useEffect(() => {
        setScriptPreview(initialScript);
    }, [initialScript]);

    const handleSave = useCallback(async (manual = false) => {
        if (!isDirty && manual) {
            toast.info("当前没有更改需要保存");
            return;
        }
        if (!isDirty && !manual) return;

        setIsSaving(true);
        try {
            const result = await apiPatch(`/api/episodes/${episodeId}/story`, { rawText: storyText });
            if (!result.success) {
                throw new Error(result.error || "保存失败");
            }

            setLastSavedText(storyText);

            if (manual) {
                toast.success("剧本已保存");
            }
        } catch (error) {
            toast.error("保存剧本失败");
            console.error(error);
        } finally {
            setIsSaving(false);
        }
    }, [storyText, isDirty, episodeId, toast]);

    // Auto-save effect - optimized to avoid dependency on handleSave
    useEffect(() => {
        if (debouncedStoryText !== lastSavedText && debouncedStoryText.trim().length >= 10) {
            // Only auto-save if text is different and meets minimum length requirement
            const performAutoSave = async () => {
                setIsSaving(true);
                try {
                    const result = await apiPatch(`/api/episodes/${episodeId}/story`, { rawText: debouncedStoryText });
                    if (result.success) {
                        setLastSavedText(debouncedStoryText);
                    }
                } catch (error) {
                    // Silent fail for auto-save - user can manually save if needed
                    console.error("Auto-save failed:", error);
                } finally {
                    setIsSaving(false);
                }
            };
            performAutoSave();
        }
    }, [debouncedStoryText, lastSavedText, episodeId]);

    const handleParse = useCallback(async () => {
        if (!storyText.trim() || storyText.length < 10) {
            toast.error("故事内容至少需要10个字符");
            return;
        }

        setIsParsing(true);
        setScriptPreview(null);
        setParseProgress(0);
        setParseStep("");
        toast.info("开始解析故事，请稍候...");

        try {
            const result = await apiPost<ParseStoryResponse>(
                `/api/episodes/${episodeId}/story/parse`,
                { rawText: storyText, detailLevel, videoMode }
            );

            if (!result.success || !result.data) {
                throw new Error(result.error || "解析失败");
            }

            let resultData: ParseStoryResponse = result.data;
            const status = result.status || 200;

            // Handle Async Task
            if (status === 202 && resultData.taskId) {
                const taskId = resultData.taskId;
                parseTaskIdRef.current = taskId;
                setParseProgress(0);
                setParseStep(mapParseStepMessage("初始化"));

                if (!isConnected) {
                    pollIntervalRef.current = setInterval(async () => {
                        try {
                            const res = await fetch(`/api/episodes/${episodeId}/tasks`);
                            const json = await res.json();
                            const tasks = json?.tasks as Array<{ id: string; status: string; progress?: number | null; metadata?: unknown }> | undefined;
                            const task = tasks?.find((t) => t.id === taskId);
                            if (task?.status === "RUNNING") {
                                const pct = typeof task.progress === "number" ? Math.min(100, Math.max(0, task.progress)) : 0;
                                const meta = task.metadata as { message?: string } | undefined;
                                const msg = typeof meta?.message === "string" ? meta.message : undefined;
                                setParseProgress(pct);
                                setParseStep(mapParseStepMessage(msg));
                            }
                        } catch {
                            // Ignore polling errors
                        }
                    }, PARSE_POLL_INTERVAL_MS);
                }

                const payload = await waitForTask(taskId);

                // Check for task failure
                if (payload.status === "FAILED") {
                    throw new Error(payload.error || "解析任务失败");
                }

                const metadata = payload.metadata as StoryParsingTaskMetadata;

                if (metadata?.result) {
                    resultData = metadata.result;
                }
            }

            onParseSuccess?.(resultData);
            setScriptPreview(resultData.script || null);

            // Enhanced success message with details
            const sceneCount = resultData.sceneCount || resultData.story?.scenes?.length || 0;
            const charCount = resultData.characters?.length || 0;
            const panelCount = resultData.panelCount || 0;

            // Build success message
            const parts = [
                `${sceneCount} 个场景`,
                `${charCount} 个角色`,
            ];
            if (panelCount > 0) {
                parts.push(`${panelCount} 个分镜`);
            }
            toast.success(`解析完成：${parts.join("、")}`);

            // Show new assets notification
            if (resultData.newCharacters?.length || resultData.newScenes?.length) {
                const newItems: string[] = [];
                if (resultData.newCharacters?.length) {
                    newItems.push(`${resultData.newCharacters.length} 个新角色`);
                }
                if (resultData.newScenes?.length) {
                    newItems.push(`${resultData.newScenes.length} 个新场景`);
                }
                setTimeout(() => {
                    toast.info(`发现 ${newItems.join("、")}，可添加至系列库`);
                }, 800);
            }

            // Check reference image status after parsing
            try {
                const statusResult = await apiGet<{ data: ReferenceStatus }>(
                    `/api/episodes/${episodeId}/references/status`
                );

                if (statusResult.success && statusResult.data?.data?.hasAnyMissing) {
                    // Extend result data with reference status
                    const extendedData: ParseSuccessData = {
                        ...resultData,
                        referenceStatus: statusResult.data.data,
                    };
                    onParseSuccess?.(extendedData);
                }
            } catch (error) {
                // Silently fail - reference check is not critical
                console.warn("Failed to check reference status:", error);
            }
        } catch (err) {
            const message = getUserFriendlyErrorMessage(err);
            toast.error(message);
        } finally {
            if (pollIntervalRef.current) {
                clearInterval(pollIntervalRef.current);
                pollIntervalRef.current = null;
            }
            parseTaskIdRef.current = null;
            setParseProgress(0);
            setParseStep("");
            setIsParsing(false);
        }
    }, [storyText, episodeId, toast, onParseSuccess, waitForTask, detailLevel, isConnected, videoMode]);

    const setVideoMode = useCallback(async (mode: "dialogue" | "narrative") => {
        if (mode === videoMode) return;

        const previousMode = videoMode;
        const requestId = videoModeRequestSeqRef.current + 1;
        videoModeRequestSeqRef.current = requestId;
        pendingVideoModeRef.current = mode;
        setVideoModeState(mode);

        try {
            const result = await apiPatch(`/api/episodes/${episodeId}`, { videoMode: mode });
            if (!result.success) {
                throw new Error(result.error || "保存失败");
            }

            // If parent already synced to the same mode, clear pending marker.
            if (videoModeRequestSeqRef.current === requestId && initialVideoMode === mode) {
                pendingVideoModeRef.current = null;
            }
        } catch (err) {
            // A newer request is in flight/completed; ignore older failures.
            if (videoModeRequestSeqRef.current !== requestId) {
                return;
            }

            pendingVideoModeRef.current = null;
            // Only roll back if parent state has not already converged to target mode.
            if (initialVideoMode !== mode) {
                setVideoModeState(previousMode);
            }
            toast.error(getUserFriendlyErrorMessage(err, "叙事模式保存失败"));
        }
    }, [episodeId, initialVideoMode, toast, videoMode]);

    const handleSmartGenerate = useCallback(async (type: "create" | "improve") => {
        if (!smartPrompt.trim()) {
            toast.error("请输入创作提示");
            return;
        }

        setIsGeneratingStory(true);
        toast.info(type === "create" ? "智能助手正在创作故事..." : "智能助手正在优化文案...");

        try {
            const result = await apiPost<{ result?: string; taskId?: string }>(
                `/api/episodes/${episodeId}/story/generate`,
                {
                    type,
                    prompt: smartPrompt,
                    currentText: type === "improve" ? storyText : undefined,
                    genre: type === "create" ? selectedGenre : undefined,
                    length: type === "create" ? selectedLength : undefined
                }
            );

            if (!result.success || !result.data) {
                throw new Error(result.error || "生成失败");
            }

            const data = result.data;
            let resultText = data.result;
            const status = result.status || 200;

            // Handle Async Task
            if (status === 202 && data.taskId) {
                const payload = await waitForTask(data.taskId);

                // Check for task failure
                if (payload.status === "FAILED") {
                    throw new Error(payload.error || "生成任务失败");
                }

                const meta = payload.metadata as StoryGenerationTaskMetadata;
                if (meta?.result) {
                    resultText = meta.result;
                }
            }

            if (resultText) {
                setStoryText(resultText);
                const wordCount = resultText.length;
                toast.success(type === "create"
                    ? `故事创作完成！共 ${wordCount} 字`
                    : "文案优化完成！");
                setIsSmartAssistantOpen(false);
                setSmartPrompt("");
            } else {
                toast.error("生成结果为空，请重试");
            }
        } catch (err) {
            const message = getUserFriendlyErrorMessage(err);
            toast.error(message);
        } finally {
            setIsGeneratingStory(false);
        }
    }, [smartPrompt, storyText, episodeId, toast, waitForTask, selectedGenre, selectedLength]);

    // Derived state
    const wordCount = storyText.length;
    const recommendedMin = 500;
    const recommendedMax = 2000;
    const isRecommendedLength = wordCount >= recommendedMin && wordCount <= recommendedMax;
    const paragraphCount = storyText.trim()
        ? storyText.split(/\n\n+/).filter(p => p.trim()).length
        : 0;

    // Word count milestone notification
    useEffect(() => {
        if (!hasReachedRecommendedLength && wordCount >= recommendedMin && wordCount <= recommendedMax) {
            setHasReachedRecommendedLength(true);
            toast.success(`已达到推荐字数（${recommendedMin}-${recommendedMax}字）`);
        }
    }, [wordCount, hasReachedRecommendedLength, toast]);

    // Helper functions with feedback
    const toggleFullscreen = useCallback((value: boolean) => {
        setIsFullscreen(value);
        toast.info(value ? "已进入全屏模式（按退出键退出）" : "已退出全屏");
    }, [toast]);

    const toggleSmartAssistant = useCallback((value: boolean) => {
        setIsSmartAssistantOpen(value);
        if (value) {
            toast.info("智能助手可帮您：创作新故事或优化现有文案");
        }
    }, [toast]);

    return {
        storyText,
        setStoryText,
        isParsing,
        parseProgress,
        parseStep,
        isPreviewMode,
        setIsPreviewMode,
        isFullscreen,
        setIsFullscreen,
        isSmartAssistantOpen,
        setIsSmartAssistantOpen,
        smartPrompt,
        setSmartPrompt,
        isGeneratingStory,
        selectedGenre,
        setSelectedGenre,
        selectedLength,
        setSelectedLength,

        videoMode,
        setVideoMode,
        detailLevel,
        setDetailLevel,
        wordCount,
        recommendedMin,
        recommendedMax,
        isRecommendedLength,
        paragraphCount,
        handleParse,
        handleSmartGenerate,
        handleSave,
        isSaving,
        isDirty,
        toggleFullscreen,
        toggleSmartAssistant,
        scriptPreview,
    };
}
