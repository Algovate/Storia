"use client";

import { useCallback } from "react";
import type { Panel } from "@/types/episode";
import { useToast } from "@/components/ui";

interface UsePanelModelUpdateOptions {
    modelType: "video" | "image";
    onPanelUpdate?: (updates: Partial<Panel>) => Promise<void>;
}

interface UsePanelModelUpdateReturn {
    updateModel: (newModel: string | null) => Promise<void>;
}

/**
 * Custom hook for updating panel model settings (video or image)
 * Handles the update logic and toast notifications
 */
export function usePanelModelUpdate({
    modelType,
    onPanelUpdate,
}: UsePanelModelUpdateOptions): UsePanelModelUpdateReturn {
    const { success, error: showError } = useToast();

    const updateModel = useCallback(
        async (newModel: string | null) => {
            if (!onPanelUpdate) {
                showError("Panel更新功能不可用");
                return;
            }

            const fieldName = modelType === "video" ? "videoModel" : "imageGenModel";
            const modelLabel = modelType === "video" ? "视频" : "图像";

            try {
                await onPanelUpdate({ [fieldName]: newModel });
                success(
                    newModel
                        ? `已切换到自定义${modelLabel}模型: ${newModel}`
                        : `已恢复使用剧集默认${modelLabel}模型`
                );
            } catch (error) {
                console.error(`Failed to update ${fieldName}:`, error);
                showError(`无法更新${modelLabel}模型，请重试`);
            }
        },
        [modelType, onPanelUpdate, success, showError]
    );

    return { updateModel };
}
