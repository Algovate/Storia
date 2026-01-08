import { useState, useCallback } from "react";
import { useToast } from "@/components/ui";
import {
    validatePanelContent,
    getAIOrchestrationErrorMessage,
    formatOrchestrationSuccess,
    type OrchestrationResponse,
    type OrchestrationTrack
} from "@/lib/audio/orchestrationUtils";

export interface OrchestratePanelInput {
    panelId: string;
    narration: string | null;
    dialogue: string | null;
}

export interface OrchestrationResult {
    success: boolean;
    tracks?: OrchestrationTrack[];
    totalDuration?: number;
    directorNotes?: string;
    error?: string;
}

/**
 * Custom hook for AI audio orchestration
 * 
 * Handles the complete flow of AI orchestration including:
 * - Content validation
 * - API calls to the orchestration endpoint
 * - Loading state management
 * - User feedback (toasts)
 * - Error handling
 * 
 * @param episodeId - The ID of the episode
 * @returns Object with orchestrate function and loading state
 */
export function useAIOrchestration(episodeId: string) {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<Error | null>(null);
    const { success, error: errorToast, info } = useToast();

    const orchestrate = useCallback(async (
        input: OrchestratePanelInput
    ): Promise<OrchestrationResult> => {
        // Reset previous error
        setError(null);

        // Validate panel content
        const validation = validatePanelContent(input.narration, input.dialogue);
        if (!validation.valid) {
            errorToast(validation.error!);
            return {
                success: false,
                error: validation.error
            };
        }

        setIsLoading(true);
        info("正在分析分镜内容，AI 编排音画时间线...");

        try {
            const response = await fetch(`/api/episodes/${episodeId}/audio/plan`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    panelId: input.panelId,
                    narration: input.narration,
                    dialogue: input.dialogue,
                }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                const errorMessage = errorData.error || "编排失败";
                throw new Error(errorMessage);
            }

            const data: OrchestrationResponse = await response.json();

            // Show success message
            const trackCount = data.tracks?.length || 0;
            const successMessage = formatOrchestrationSuccess(trackCount, data.totalDuration);
            success(successMessage);

            // Show director notes if available
            if (data.directorNotes) {
                setTimeout(() => {
                    info(`导演笔记：${data.directorNotes}`);
                }, 800);
            }

            return {
                success: true,
                tracks: data.tracks,
                totalDuration: data.totalDuration,
                directorNotes: data.directorNotes
            };

        } catch (err) {
            console.error("AI Orchestration Error:", err);

            const friendlyMessage = getAIOrchestrationErrorMessage(err);
            const errorMessage = `AI 编排失败：${friendlyMessage}`;

            setError(err instanceof Error ? err : new Error(friendlyMessage));
            errorToast(errorMessage);

            return {
                success: false,
                error: friendlyMessage
            };

        } finally {
            setIsLoading(false);
        }
    }, [episodeId, success, errorToast, info]);

    return {
        orchestrate,
        isLoading,
        error
    };
}
