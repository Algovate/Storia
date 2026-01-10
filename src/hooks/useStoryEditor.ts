import { useState, useCallback, useEffect } from "react";
import { useToast } from "@/components/ui";
import { useDebounce } from "@/hooks/useDebounce";
import type { Character, Scene } from "@/types/episode";
import { useAsyncTaskWaiter } from "@/hooks/useAsyncTaskWaiter";
import type { TaskUpdatePayload } from "@/types/socket";
import { useScriptDetailLevel } from "@/hooks/useScriptDetailLevel";
import type { ScriptResult } from "@/types/script";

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
}

interface UseStoryEditorOptions {
    episodeId: string;
    initialText?: string;
    initialScript?: ScriptResult | null;
    onParseSuccess?: (data: ParseSuccessData) => void;
}

/**
 * Convert technical API errors to user-friendly Chinese messages
 */
function getUserFriendlyErrorMessage(error: unknown): string {
    const errorMessage = error instanceof Error ? error.message : String(error);

    // Common API errors
    if (errorMessage.includes("location is not supported") || errorMessage.includes("FAILED_PRECONDITION")) {
        return "AI 服务在当前地区不可用，请检查网络代理设置";
    }
    if (errorMessage.includes("RESOURCE_EXHAUSTED") || errorMessage.includes("quota")) {
        return "API 配额已用尽，请稍后重试";
    }
    if (errorMessage.includes("RATE_LIMIT") || errorMessage.includes("rate limit")) {
        return "请求过于频繁，请稍后重试";
    }
    if (errorMessage.includes("timeout") || errorMessage.includes("DEADLINE_EXCEEDED")) {
        return "请求超时，请稍后重试";
    }
    if (errorMessage.includes("Failed to fetch") || errorMessage.includes("network")) {
        return "网络连接失败，请检查网络设置";
    }
    if (errorMessage.includes("UNAVAILABLE") || errorMessage.includes("503")) {
        return "AI 服务暂时不可用，请稍后重试";
    }

    // Return cleaned message
    return errorMessage.replace(/^Error:\s*/i, "").slice(0, 100) || "操作失败，请重试";
}

export function useStoryEditor({ episodeId, initialText = "", initialScript = null, onParseSuccess }: UseStoryEditorOptions) {
    const toast = useToast();
    const [storyText, setStoryText] = useState(initialText);

    // Track if user has reached recommended length milestone
    const [hasReachedRecommendedLength, setHasReachedRecommendedLength] = useState(false);

    // Update story text when initialText changes
    // Update story text when initialText changes
    useEffect(() => {
        if (initialText) {
            setStoryText(initialText);
            setLastSavedText(initialText);
        }
    }, [initialText]);

    // Save functionality
    const [isSaving, setIsSaving] = useState(false);
    const [lastSavedText, setLastSavedText] = useState(initialText);
    const isDirty = storyText !== lastSavedText;

    // Debounced text for auto-save
    const debouncedStoryText = useDebounce(storyText, 2000);

    const handleSave = useCallback(async (manual = false) => {
        if (!isDirty && manual) {
            toast.info("当前没有更改需要保存");
            return;
        }
        if (!isDirty && !manual) return;

        setIsSaving(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/story`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ rawText: storyText }),
            });

            if (!res.ok) throw new Error("保存失败");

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

    // Auto-save effect
    useEffect(() => {
        if (debouncedStoryText !== lastSavedText) {
            handleSave(false);
        }
    }, [debouncedStoryText, lastSavedText, handleSave]);

    useEffect(() => {
        setScriptPreview(initialScript);
    }, [initialScript]);

    // ... states ...
    const [isParsing, setIsParsing] = useState(false);
    const [isPreviewMode, setIsPreviewMode] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isSmartAssistantOpen, setIsSmartAssistantOpen] = useState(false);
    const [smartPrompt, setSmartPrompt] = useState("");
    const [isGeneratingStory, setIsGeneratingStory] = useState(false);
    const { detailLevel, setDetailLevel } = useScriptDetailLevel(episodeId);
    const [scriptPreview, setScriptPreview] = useState<ScriptResult | null>(initialScript);

    // Genre and length state
    const [selectedGenre, setSelectedGenre] = useState<string | null>(null);
    const [selectedLength, setSelectedLength] = useState("standard");

    // Initialize async task waiter
    const { waitForTask } = useAsyncTaskWaiter<TaskUpdatePayload>({
        episodeId,
        resolveResult: (payload) => payload,
    });


    const handleParse = useCallback(async () => {
        if (!storyText.trim() || storyText.length < 10) {
            toast.error("故事内容至少需要10个字符");
            return;
        }

        setIsParsing(true);
        setScriptPreview(null);
        toast.info("开始解析故事，请稍候...");

        try {
            const res = await fetch(`/api/episodes/${episodeId}/story/parse`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ rawText: storyText, detailLevel }),
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "解析失败");
            }

            let resultData = data;

            // Handle Async Task
            if (res.status === 202 && data.taskId) {
                const payload = await waitForTask(data.taskId);

                // Check for task failure
                if (payload.status === "FAILED") {
                    throw new Error(payload.error || "解析任务失败");
                }

                const metadata = payload.metadata as { result?: ParseSuccessData; story?: unknown };

                if (metadata && metadata.result) {
                    resultData = metadata.result;
                } else if (metadata && metadata.story) {
                    resultData = metadata as unknown as ParseSuccessData;
                } else {
                    if (typeof payload.metadata === 'string') {
                        try {
                            const parsedMeta = JSON.parse(payload.metadata);
                            resultData = parsedMeta.result || parsedMeta;
                        } catch { /* ignore */ }
                    }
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
        } catch (err) {
            const message = getUserFriendlyErrorMessage(err);
            toast.error(message);
        } finally {
            setIsParsing(false);
        }
    }, [storyText, episodeId, toast, onParseSuccess, waitForTask, detailLevel]);

    const handleSmartGenerate = useCallback(async (type: "create" | "improve") => {
        if (!smartPrompt.trim()) {
            toast.error("请输入创作提示");
            return;
        }

        setIsGeneratingStory(true);
        toast.info(type === "create" ? "AI 正在创作故事..." : "AI 正在优化文案...");

        try {
            const res = await fetch(`/api/episodes/${episodeId}/story/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    type,
                    prompt: smartPrompt,
                    currentText: type === "improve" ? storyText : undefined,
                    genre: type === "create" ? selectedGenre : undefined,
                    length: type === "create" ? selectedLength : undefined
                }),
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "生成失败");
            }

            let resultText = data.result;

            // Handle Async Task
            if (res.status === 202 && data.taskId) {
                const payload = await waitForTask(data.taskId);

                // Check for task failure
                if (payload.status === "FAILED") {
                    throw new Error(payload.error || "生成任务失败");
                }

                // Safe extract metadata
                let meta = payload.metadata;
                if (typeof meta === 'string') {
                    try { meta = JSON.parse(meta); } catch { /* ignore */ }
                }

                interface StoryTaskMetadata { result?: string; story?: unknown; }
                const metaResult = meta as StoryTaskMetadata;
                if (metaResult && metaResult.result) {
                    resultText = metaResult.result;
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
    }, [wordCount, recommendedMin, recommendedMax, hasReachedRecommendedLength, toast]);

    // Helper functions with feedback
    const toggleFullscreen = useCallback((value: boolean) => {
        setIsFullscreen(value);
        toast.info(value ? "已进入全屏模式（ESC退出）" : "已退出全屏");
    }, [toast]);

    const toggleSmartAssistant = useCallback((value: boolean) => {
        setIsSmartAssistantOpen(value);
        if (value) {
            toast.info("AI 助手可帮您：创作新故事或优化现有文案");
        }
    }, [toast]);

    return {
        storyText,
        setStoryText,
        isParsing,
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
