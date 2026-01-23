import { useCallback } from "react";
import type { Episode } from "@/types/episode";

interface UsePanelsConfigActionsOptions {
    episodeId: string;
    onEpisodeUpdate: (episode: Episode) => void;
    toast: { success: (msg: string) => void; error: (msg: string) => void };
}

export function usePanelsConfigActions({ episodeId, onEpisodeUpdate, toast }: UsePanelsConfigActionsOptions) {
    const handleTargetDurationChange = useCallback(async (value: number) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ targetDuration: value }),
            });
            if (!res.ok) throw new Error("Failed to update target duration");
            const updated = await res.json();
            onEpisodeUpdate(updated);
            toast.success("目标时长已更新");
        } catch (error) {
            console.error("Failed to update target duration:", error);
            toast.error("目标时长更新失败");
            throw error;
        }
    }, [episodeId, onEpisodeUpdate, toast]);

    const handleVideoModelChange = useCallback(async (model: string) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ videoModel: model }),
            });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || "Failed to update video model");
            }
            const updated = await res.json();
            onEpisodeUpdate(updated);
            toast.success(`视频模型已切换至: ${model}`);
        } catch (error) {
            console.error("Failed to update video model:", error);
            const errorMessage = error instanceof Error ? error.message : "视频模型更新失败";
            toast.error(errorMessage);
            throw error;
        }
    }, [episodeId, onEpisodeUpdate, toast]);

    const handleImageModelChange = useCallback(async (model: string) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ imageGenModel: model }),
            });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || "Failed to update image model");
            }
            const updated = await res.json();
            onEpisodeUpdate(updated);
            toast.success(`图像模型已切换至: ${model}`);
        } catch (error) {
            console.error("Failed to update image model:", error);
            const errorMessage = error instanceof Error ? error.message : "图像模型更新失败";
            toast.error(errorMessage);
            throw error;
        }
    }, [episodeId, onEpisodeUpdate, toast]);

    return {
        handleTargetDurationChange,
        handleVideoModelChange,
        handleImageModelChange,
    };
}
