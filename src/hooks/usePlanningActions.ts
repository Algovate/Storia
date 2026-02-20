import { useState } from 'react';
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import type { SeriesOutlineFormState } from "@/types/planning";

interface UsePlanningActionsProps {
    seriesId: string;
    outline: SeriesOutlineFormState;
}

export function usePlanningActions({
    seriesId,
    outline
}: UsePlanningActionsProps) {
    const router = useRouter();
    const { success, error } = useToast();
    const [isPlanningArcs, setIsPlanningArcs] = useState(false);
    const [isPlanningEpisodes, setIsPlanningEpisodes] = useState(false);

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

            success(`AI 规划完成，已创建 ${data.arcCount} 个剧情篇章`);

            // Force update to ensure fresh data (arc planning auto-saves via API)
            // Force update to ensure fresh data (arc planning auto-saves via API)
            // router.refresh() in finally block handles this

        } catch (err) {
            error("规划篇章失败");
            console.error(err);
        } finally {
            setIsPlanningArcs(false);
            router.refresh();
        }
    };

    const handlePlanEpisodes = async (arcId: string) => {
        setIsPlanningEpisodes(true);
        try {
            const response = await fetch(`/api/series/${seriesId}/novel/plan-episodes`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ arcId }),
            });

            if (!response.ok) throw new Error("规划分集失败");

            const data = await response.json();

            success(`AI 规划完成，已创建 ${data.count || 0} 个分集概要`);

        } catch (err) {
            error("规划分集失败");
            console.error(err);
            throw err;
        } finally {
            setIsPlanningEpisodes(false);
        }
    };

    return {
        isPlanningArcs,
        isPlanningEpisodes,
        handlePlanArcs,
        handlePlanEpisodes,
    };
}
