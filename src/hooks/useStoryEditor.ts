import { useState, useCallback, useEffect } from "react";
import { useToast } from "@/components/ui";
import type { Character, Scene } from "@/types/project";
import { useAsyncTaskWaiter } from "@/hooks/useAsyncTaskWaiter";
import type { TaskUpdatePayload } from "@/types/socket";

interface ParseSuccessData {
    characters?: Character[];
    story?: {
        scenes?: Scene[];
    };
    // New assets for promotion to series
    newCharacters?: { id: string; name: string; description?: string | null }[];
    newScenes?: { id: string; name: string; setting?: string | null }[];
}

interface UseStoryEditorOptions {
    projectId: string;
    initialText?: string;
    onParseSuccess?: (data: ParseSuccessData) => void;
}

export function useStoryEditor({ projectId, initialText = "", onParseSuccess }: UseStoryEditorOptions) {
    const toast = useToast();
    const [storyText, setStoryText] = useState(initialText);

    // Update story text when initialText changes
    useEffect(() => {
        if (initialText && storyText !== initialText) {
            setStoryText(initialText);
        }
    }, [initialText, storyText]);

    // ... states ...
    const [isParsing, setIsParsing] = useState(false);
    const [isPreviewMode, setIsPreviewMode] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isSmartAssistantOpen, setIsSmartAssistantOpen] = useState(false);
    const [smartPrompt, setSmartPrompt] = useState("");
    const [isGeneratingStory, setIsGeneratingStory] = useState(false);

    // Genre and length state
    const [selectedGenre, setSelectedGenre] = useState<string | null>(null);
    const [selectedLength, setSelectedLength] = useState("standard");

    // Initialize async task waiter
    const { waitForTask } = useAsyncTaskWaiter<TaskUpdatePayload>({
        projectId,
        resolveResult: (payload) => payload,
    });


    const handleParse = useCallback(async () => {
        if (!storyText.trim() || storyText.length < 10) {
            toast.error("故事内容至少需要10个字符");
            return;
        }

        setIsParsing(true);
        try {
            const res = await fetch(`/api/projects/${projectId}/story/parse`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ rawText: storyText }),
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "解析失败");
            }

            let resultData = data;

            // Handle Async Task
            if (res.status === 202 && data.taskId) {
                const payload = await waitForTask(data.taskId);
                if (payload.metadata && (payload.metadata as any).result) {
                    // Extract result (which matches the old sync response structure)
                    // Note: handleStoryParsingTask puts the result object in metadata
                    // but wait! handleStoryParsingTask put result in metadata but we emitted it as metadata too.
                    // Let's check handleStoryParsingTask:
                    // emitTaskComplete({ ..., metadata: completionResult })
                    // So payload.metadata IS cancellationResult.
                    resultData = payload.metadata;
                } else if (payload.metadata && (payload.metadata as any).story) {
                    // Maybe we emitted it directly?
                    resultData = payload.metadata;
                } else {
                    // Fallback or error?
                    // If polling returns DB record, metadata is string.
                    // useAsyncTaskWaiter polling parses res.json().
                    // But tasks/route.ts (GET) returns tasks with metadata string.
                    // So we might need to JSON.parse metadata if it came from polling fallback.
                    if (typeof payload.metadata === 'string') {
                        try {
                            const parsedMeta = JSON.parse(payload.metadata);
                            resultData = parsedMeta.result || parsedMeta;
                        } catch (e) { }
                    }
                }
            }

            onParseSuccess?.(resultData);
            toast.success("故事解析成功！");
        } catch (err) {
            let message = err instanceof Error ? err.message : "解析故事失败";
            if (message.includes("Failed to fetch")) {
                message = "请求超时或网络异常，请重试";
            }
            toast.error(message);
        } finally {
            setIsParsing(false);
        }
    }, [storyText, projectId, toast, onParseSuccess, waitForTask]);

    const handleSmartGenerate = useCallback(async (type: "create" | "improve") => {
        console.log("[handleSmartGenerate] called with:", { type, smartPrompt, selectedGenre, selectedLength });
        if (!smartPrompt.trim()) {
            console.log("[handleSmartGenerate] Empty prompt, returning early");
            return;
        }

        setIsGeneratingStory(true);
        console.log("[handleSmartGenerate] setIsGeneratingStory(true)");
        try {
            console.log("[handleSmartGenerate] Fetching /api/projects/${projectId}/story/generate");
            const res = await fetch(`/api/projects/${projectId}/story/generate`, {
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
            console.log("[handleSmartGenerate] Response status:", res.status);



            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "生成失败");
            }

            let resultText = data.result;

            // Handle Async Task
            if (res.status === 202 && data.taskId) {
                const payload = await waitForTask(data.taskId);

                // Handle metadata from socket (obj) or polling (string?)
                // Socket payload.metadata is object.
                // Polling payload (TaskWithPanel from tasks GET) has metadata string.
                // But useAsyncTaskWaiter handles the task object but doesn't auto-parse metadata string if generic T is void.
                // But here T is TaskUpdatePayload.

                // Let's safe extract
                let meta = payload.metadata;
                if (typeof meta === 'string') {
                    try { meta = JSON.parse(meta); } catch { }
                }

                // meta should contain 'result' field (text)
                if (meta && (meta as any).result) {
                    resultText = (meta as any).result;
                }
            }

            if (resultText) {
                setStoryText(resultText);
                toast.success(type === "create" ? "故事生成成功！" : "故事优化成功！");
                setIsSmartAssistantOpen(false);
                setSmartPrompt("");
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "请求失败，请稍后重试");
        } finally {
            setIsGeneratingStory(false);
        }
    }, [smartPrompt, storyText, projectId, toast, waitForTask, selectedGenre, selectedLength]);

    // Derived state
    const wordCount = storyText.length;
    const recommendedMin = 500;
    const recommendedMax = 2000;
    const isRecommendedLength = wordCount >= recommendedMin && wordCount <= recommendedMax;
    const paragraphCount = storyText.trim()
        ? storyText.split(/\n\n+/).filter(p => p.trim()).length
        : 0;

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
        wordCount,
        recommendedMin,
        recommendedMax,
        isRecommendedLength,
        paragraphCount,
        handleParse,
        handleSmartGenerate,
    };
}

