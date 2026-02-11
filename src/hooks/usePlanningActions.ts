import { useState } from 'react';
import { useToast } from "@/components/ui/Toast";
import type { SeriesOutlineFormState } from "@/types/planning";

interface UsePlanningActionsProps {
    seriesId: string;
    outline: SeriesOutlineFormState;
    saveOutline: () => Promise<{ success: boolean; message?: string }>;
}

export function usePlanningActions({
    seriesId,
    outline,
    saveOutline
}: UsePlanningActionsProps) {
    const { success, error } = useToast();
    const [isPlanningArcs, setIsPlanningArcs] = useState(false);

    const handlePlanArcs = async () => {
        // Validation: Check if chapters exist
        const chapters = outline.parsedChapters ? JSON.parse(outline.parsedChapters as string) : [];
        if (chapters.length === 0) {
            error("请先在小说视图上传文件并解析");
            return;
        }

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
            window.location.reload();

        } catch (err) {
            error("规划篇章失败");
            console.error(err);
        } finally {
            setIsPlanningArcs(false);
        }
    };

    return {
        isPlanningArcs,
        handlePlanArcs
    };
}


