import { useState } from 'react';
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import type { SeriesOutlineFormState } from "@/types/planning";

interface UsePlanningActionsProps {
    seriesId: string;
    outline: SeriesOutlineFormState;
}

function mapPlanEpisodesErrorMessage(message: string, status?: number): string {
    const normalized = message.toLowerCase();

    if (
        status === 503 ||
        normalized.includes("service is busy") ||
        normalized.includes("overloaded") ||
        normalized.includes("busy")
    ) {
        return "AI 服务繁忙，请稍后重试（已有内容已保留）";
    }

    if (status === 401 || status === 403 || normalized.includes("unauthorized") || normalized.includes("forbidden")) {
        return "当前账号无权限执行分集规划";
    }

    if (normalized.includes("story arc not found")) {
        return "未找到对应剧情弧，请刷新后重试";
    }

    if (normalized.includes("no chapters found for this arc")) {
        return "该剧情弧未关联章节，暂时无法规划分集";
    }

    if (normalized.includes("series or outline not found")) {
        return "未找到系列大纲，请先完成大纲解析";
    }

    return "规划分集失败，请稍后重试";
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

            if (!response.ok) {
                let serverMessage = `HTTP ${response.status}`;
                try {
                    const payload = await response.json() as { error?: string };
                    if (payload?.error) {
                        serverMessage = payload.error;
                    }
                } catch {
                    // Keep fallback HTTP status message
                }
                throw new Error(mapPlanEpisodesErrorMessage(serverMessage, response.status));
            }

            const data = await response.json();

            success(`AI 规划完成，已创建 ${data.count || 0} 个分集概要`);

        } catch (err) {
            const message = err instanceof Error ? err.message : "规划分集失败，请稍后重试";
            error(message);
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
