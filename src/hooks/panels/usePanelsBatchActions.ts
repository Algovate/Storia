import { useCallback } from "react";
import type { Panel } from "@/types/episode";

interface UsePanelsBatchActionsOptions {
    episodeId: string;
    panels: Panel[];
    isBatchMode: boolean;
    isBatchOperating: boolean;
    selectedPanelIds: Set<string>;
    setTaskLastUpdate: (value: number) => void;
    toast: { success: (msg: string) => void; error: (msg: string) => void; warning: (msg: string) => void };
    applyVideoConfigs: (selectedIds: Set<string>) => Promise<void>;
    generateBgmAndSfx: (selectedIds: Set<string>, options: { bgm: boolean; sfx: boolean }) => Promise<void>;
    generateSpeech: (targetPanels: Panel[], mode: "fill" | "force") => Promise<void>;
    getSpeakablePanels: (targetPanels: Panel[]) => Panel[];
}

export function usePanelsBatchActions({
    episodeId,
    panels,
    isBatchMode,
    isBatchOperating,
    selectedPanelIds,
    setTaskLastUpdate,
    toast,
    applyVideoConfigs,
    generateBgmAndSfx,
    generateSpeech,
    getSpeakablePanels,
}: UsePanelsBatchActionsOptions) {
    const handleBatchEnhanceDetails = useCallback(async () => {
        const targetPanels = isBatchMode && selectedPanelIds.size > 0
            ? panels.filter((panel) => selectedPanelIds.has(panel.id))
            : panels;

        if (targetPanels.length === 0) {
            toast.error("没有可增强的分镜");
            return;
        }

        if (isBatchOperating) {
            toast.warning("请等待当前批量操作完成");
            return;
        }

        try {
            const res = await fetch(`/api/episodes/${episodeId}/panels/batch-expand-action`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    panelIds: targetPanels.map((panel) => panel.id),
                }),
            });

            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.error || "提交任务失败");
            }

            const result = await res.json();
            toast.success(`已提交 ${result.taskCount} 个细节增强任务到队列`);
            setTaskLastUpdate(Date.now());
        } catch (error) {
            const message = error instanceof Error ? error.message : "提交任务失败";
            toast.error(`批量增强失败: ${message}`);
        }
    }, [episodeId, isBatchMode, selectedPanelIds, panels, toast, setTaskLastUpdate, isBatchOperating]);

    const applySmartConfig = useCallback(async (
        selectedIds: Set<string>,
        options?: { bgm: boolean; sfx: boolean; speech: boolean }
    ) => {
        await applyVideoConfigs(selectedIds);

        if (options?.bgm || options?.sfx) {
            await generateBgmAndSfx(selectedIds, options);
        }

        if (options?.speech) {
            const targetPanels = panels.filter((panel) => selectedIds.has(panel.id));
            const speakablePanels = getSpeakablePanels(targetPanels);
            if (speakablePanels.length > 0) {
                await generateSpeech(speakablePanels, "fill");
            }
        }
    }, [applyVideoConfigs, generateBgmAndSfx, generateSpeech, getSpeakablePanels, panels]);

    return {
        handleBatchEnhanceDetails,
        applySmartConfig,
    };
}
