"use client";

import { useCallback } from "react";
import { useToast } from "@/components/ui";
import { apiPatch } from "@/lib/utils/apiClient";

interface UseEpisodeNameUpdateOptions {
    episodeId: string;
    onSuccess?: () => void | Promise<void | unknown>;
    successMessage?: string;
}

/**
 * Hook for updating episode name
 * Provides a reusable function for updating episode names across different pages
 */
export function useEpisodeNameUpdate({
    episodeId,
    onSuccess,
    successMessage = "剧集名称已更新",
}: UseEpisodeNameUpdateOptions) {
    const toast = useToast();

    const updateName = useCallback(
        async (newName: string): Promise<{ success: boolean; message?: string }> => {
            try {
                const result = await apiPatch(`/api/episodes/${episodeId}`, { name: newName });
                if (result.success) {
                    if (onSuccess) {
                        await onSuccess();
                    }
                    toast.success(successMessage);
                    return { success: true };
                } else {
                    return { success: false, message: result.error || "保存失败" };
                }
            } catch (err) {
                return { success: false, message: err instanceof Error ? err.message : "保存失败" };
            }
        },
        [episodeId, onSuccess, successMessage, toast]
    );

    return { updateName };
}
