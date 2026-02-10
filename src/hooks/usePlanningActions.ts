import { useState } from 'react';
import { useToast } from "@/components/ui/Toast";
import type { SeriesOutlineFormState } from "@/types/planning";

interface UsePlanningActionsProps {
    seriesId: string;
    viewMode: "board" | "novel";
    outline: SeriesOutlineFormState;
    saveOutline: () => Promise<{ success: boolean; message?: string }>;
    onOpenAutoSplit: () => void;
}

export function usePlanningActions({
    seriesId,
    viewMode,
    outline,
    saveOutline,
    onOpenAutoSplit
}: UsePlanningActionsProps) {
    const { success, error } = useToast();
    const [isPlanningArcs, setIsPlanningArcs] = useState(false);

    const handlePlanArcs = async () => {
        setIsPlanningArcs(true);
        try {
            const response = await fetch(`/api/series/${seriesId}/novel/plan-arcs`, {
                method: "POST"
            });

            if (!response.ok) throw new Error("规划篇章失败");

            const data = await response.json();

            // Refresh outline to propagate changes to NovelWorkspace
            await saveOutline();

            success(`AI 规划完成，已创建 ${data.arcCount} 个剧情篇章`);

            // Force update or reload to ensure fresh data
            // In a more robust implementation, we would just trigger a re-fetch of the outline
            // efficiently. For now, matching original behavior.
            window.location.reload();

        } catch (err) {
            error("规划篇章失败");
            console.error(err);
        } finally {
            setIsPlanningArcs(false);
        }
    };

    const handleSmartGenerate = () => {
        if (viewMode === "board") {
            onOpenAutoSplit();
        } else {
            // Novel Mode
            const chapters = outline.parsedChapters ? JSON.parse(outline.parsedChapters as string) : [];
            if (chapters.length === 0) {
                error("请先在左侧上传小说文件并解析");
                return;
            }
            handlePlanArcs();
        }
    };

    return {
        isPlanningArcs,
        handlePlanArcs,
        handleSmartGenerate
    };
}
