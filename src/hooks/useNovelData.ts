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
    const [uploadStatus, setUploadStatus] = useState<string>("");
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [analysisStatus, setAnalysisStatus] = useState<string>("");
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
        setUploadStatus("正在读取文件...");
        try {
            const text = await file.text();

            setUploadStatus("正在解析章节结构...");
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
            setUploadStatus(`已识别 ${data.chapterCount} 个章节，正在保存...`);

            setChapters(data.chapters);
            setUploadStatus("解析完成！");
            success(`小说解析成功。识别到 ${data.chapterCount} 个章节。`);

            // Notify parent to refresh
            onChapterParsed?.();

        } catch (err) {
            setUploadStatus("");
            error("解析小说文件失败");
            console.error(err);
        } finally {
            setIsUploading(false);
            // Clear status after a short delay
            setTimeout(() => setUploadStatus(""), 2000);
        }
    };

    // Analyze Novel (Story Bible)
    const analyzeNovel = async () => {
        if (chapters.length === 0) return;

        setIsAnalyzing(true);
        setAnalysisStatus(`正在深度分析 ${chapters.length} 个章节...`);
        try {
            const response = await fetch(`/api/series/${seriesId}/novel/analyze`, {
                method: "POST"
            });

            if (!response.ok) throw new Error("深度分析失败");

            setAnalysisStatus("正在构建故事知识库...");
            const data = await response.json();
            setStoryBible(data.knowledgeBase);
            setAnalysisStatus("分析完成！");
            success("深度分析完成！已生成角色和世界观设定。");

        } catch (err: any) {
            setAnalysisStatus("");
            console.error("Analysis error details:", err);
            const errorMessage = err.message || "未知错误";
            error(`深度分析遇到问题: ${errorMessage}。请重试，或联系管理员。`);
        } finally {
            setIsAnalyzing(false);
            // Clear status after a short delay
            setTimeout(() => setAnalysisStatus(""), 2000);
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
        uploadStatus,
        parseFile,
        isAnalyzing,
        analysisStatus,
        analyzeNovel,
        storyBible,
        setStoryBible,
        clearNovel
    };
}
