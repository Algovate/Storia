import { useState, useCallback, useEffect } from "react";
import { useToast } from "@/components/ui";
import type { Character, Scene } from "@/types/project";

interface ParseSuccessData {
    characters?: Character[];
    story?: {
        scenes?: Scene[];
    };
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
    const [isParsing, setIsParsing] = useState(false);
    const [isPreviewMode, setIsPreviewMode] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isSmartAssistantOpen, setIsSmartAssistantOpen] = useState(false);
    const [smartPrompt, setSmartPrompt] = useState("");
    const [isGeneratingStory, setIsGeneratingStory] = useState(false);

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

            onParseSuccess?.(data);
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
    }, [storyText, projectId, toast, onParseSuccess]);

    const handleSmartGenerate = useCallback(async (type: "create" | "improve") => {
        if (!smartPrompt.trim()) return;

        setIsGeneratingStory(true);
        try {
            const res = await fetch(`/api/projects/${projectId}/story/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    type,
                    prompt: smartPrompt,
                    currentText: type === "improve" ? storyText : undefined
                }),
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "生成失败");
            }

            if (data.result) {
                setStoryText(data.result);
                toast.success(type === "create" ? "故事生成成功！" : "故事优化成功！");
                setIsSmartAssistantOpen(false);
                setSmartPrompt("");
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "请求失败，请稍后重试");
        } finally {
            setIsGeneratingStory(false);
        }
    }, [smartPrompt, storyText, projectId, toast]);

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
        wordCount,
        recommendedMin,
        recommendedMax,
        isRecommendedLength,
        paragraphCount,
        handleParse,
        handleSmartGenerate,
    };
}

