import { useState } from "react";
import { StoryArc } from "@/lib/ai/story/types";
import { useToast } from "@/components/ui/Toast";

interface UseArcPlanningProps {
    seriesId: string;
    initialArcs: StoryArc[];
    onArcsUpdated: (arcs: StoryArc[]) => void;
    onEpisodesGenerated?: () => void;
}

export function useArcPlanning({ seriesId, initialArcs, onArcsUpdated, onEpisodesGenerated }: UseArcPlanningProps) {
    const { success, error } = useToast();
    const [isPlanning, setIsPlanning] = useState(false);
    const [planningArcIds, setPlanningArcIds] = useState<Set<string>>(new Set());
    const [arcs, setArcs] = useState<StoryArc[]>(initialArcs);
    const [editingArc, setEditingArc] = useState<StoryArc | null>(null);

    const planArcs = async () => {
        setIsPlanning(true);
        try {
            const response = await fetch(`/api/series/${seriesId}/novel/plan-arcs`, {
                method: "POST"
            });

            if (!response.ok) throw new Error("规划篇章失败");

            const data = await response.json();
            setArcs(data.arcs);
            onArcsUpdated(data.arcs);

            success(`已创建 ${data.arcCount} 个剧情篇章。`);
        } catch (err) {
            error("规划篇章失败");
        } finally {
            setIsPlanning(false);
        }
    };

    const planEpisodes = async (arcId: string) => {
        setPlanningArcIds(prev => new Set(prev).add(arcId));
        try {
            const response = await fetch(`/api/series/${seriesId}/novel/plan-episodes`, {
                method: "POST",
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ arcId })
            });

            if (!response.ok) throw new Error("规划分集失败");

            const data = await response.json();
            success(`已为该篇章生成 ${data.count} 集。`);
            onEpisodesGenerated?.();
        } catch (err) {
            error("生成分集失败");
        } finally {
            setPlanningArcIds(prev => {
                const next = new Set(prev);
                next.delete(arcId);
                return next;
            });
        }
    };

    const updateArc = (updatedArc: StoryArc) => {
        const newArcs = arcs.map(a => a.id === updatedArc.id ? updatedArc : a);
        setArcs(newArcs);
        onArcsUpdated(newArcs);
        success("篇章信息已更新");
    };

    return {
        arcs,
        isPlanning,
        planningArcIds,
        editingArc,
        setEditingArc,
        planArcs,
        planEpisodes,
        updateArc
    };
}
