import { useState, useEffect } from "react";
import { useToast } from "@/components/ui/Toast";
import { ParsedChapter, StoryArc } from "@/lib/ai/story/types";

interface UseNovelDataProps {
    seriesId: string;
    initialChapters?: ParsedChapter[];
    initialArcs?: StoryArc[];
    onChapterParsed?: () => void;
}

export function useNovelData({ seriesId, initialChapters = [], initialArcs = [], onChapterParsed }: UseNovelDataProps) {
    const { success, error } = useToast();
    const [chapters, setChapters] = useState<ParsedChapter[]>(initialChapters);
    const [arcs, setArcs] = useState<StoryArc[]>(initialArcs);
    const [isUploading, setIsUploading] = useState(false);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [storyBible, setStoryBible] = useState<any>(null);

    // Sync with props
    useEffect(() => {
        // Only update if standard "initial" logic implies we should sync
        // But since initialChapters changes ref often, we must rely on parent memoization
        // or checking deep equality (too expensive).
        // For now, trusting parent to memoize.
        setChapters(initialChapters);
    }, [initialChapters]);

    useEffect(() => {
        setArcs(initialArcs);
    }, [initialArcs]);

    // Parse Novel
    const parseFile = async (file: File) => {
        setIsUploading(true);
        try {
            const text = await file.text();

            const response = await fetch(`/api/series/${seriesId}/novel/parse`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    rawText: text,
                    filename: file.name
                })
            });

            if (!response.ok) throw new Error("解析小说失败");

            const data = await response.json();
            setChapters(data.chapters);
            success(`小说解析成功。识别到 ${data.chapterCount} 个章节。`);

            // Notify parent to refresh
            onChapterParsed?.();

        } catch (err) {
            error("解析小说文件失败");
            console.error(err);
        } finally {
            setIsUploading(false);
        }
    };

    // Analyze Novel (Story Bible)
    const analyzeNovel = async () => {
        if (chapters.length === 0) return;

        setIsAnalyzing(true);
        try {
            const response = await fetch(`/api/series/${seriesId}/novel/analyze`, {
                method: "POST"
            });

            if (!response.ok) throw new Error("深度分析失败");

            const data = await response.json();
            setStoryBible(data.knowledgeBase);
            success("深度分析完成！已生成角色和世界观设定。");

        } catch (err: any) {
            console.error("Analysis error details:", err);
            const errorMessage = err.message || "未知错误";
            error(`深度分析遇到问题: ${errorMessage}。请重试，或联系管理员。`);
        } finally {
            setIsAnalyzing(false);
        }
    };

    // Clear Novel Data
    const clearNovel = async () => {
        try {
            const response = await fetch(`/api/series/${seriesId}/novel/clear`, {
                method: "POST"
            });

            if (!response.ok) throw new Error("清除小说数据失败");

            setChapters([]);
            // setArcs([]); // Optional: clear arcs if needed, but keeping for now as per plan
            success("小说数据已清除");

        } catch (err) {
            error("清除过程中发生错误");
            console.error(err);
        }
    };

    return {
        chapters,
        setChapters,
        arcs,
        setArcs,
        isUploading,
        parseFile,
        isAnalyzing,
        analyzeNovel,
        storyBible,
        setStoryBible,
        clearNovel
    };
}
