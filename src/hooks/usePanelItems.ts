"use client";

import { useCallback } from "react";
import { useToast } from "@/components/ui";

interface UsePanelItemsOptions {
    episodeId: string;
    panelId: string;
    onSuccess?: () => void;
}

interface UsePanelItemsReturn {
    updateItems: (itemIds: string[]) => Promise<void>;
}

/**
 * Custom hook for updating panel items (many-to-many relationship)
 */
export function usePanelItems({
    episodeId,
    panelId,
    onSuccess
}: UsePanelItemsOptions): UsePanelItemsReturn {
    const { error: showError } = useToast();

    const updateItems = useCallback(async (itemIds: string[]) => {
        try {
            const response = await fetch(
                `/api/episodes/${episodeId}/panels/${panelId}/items`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ itemIds })
                }
            );

            if (!response.ok) {
                throw new Error('Failed to update items');
            }

            if (onSuccess) {
                onSuccess();
            } else {
                // Default behavior: reload to refresh server components/data
                window.location.reload();
            }
        } catch (error) {
            console.error('Error updating items:', error);
            showError("更新物品失败");
        }
    }, [episodeId, panelId, onSuccess, showError]);

    return { updateItems };
}
