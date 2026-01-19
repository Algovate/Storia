"use client";

import { useState, useCallback } from "react";
import { apiPost } from "@/lib/utils/apiClient";

export interface GenerationTask {
    id: string;
    type: 'BGM' | 'SFX';
    panelId: string;
    status: 'submitted' | 'processing' | 'complete' | 'error';
    trackId?: string;
    error?: string;
}

export interface GenerationResult {
    tasks: GenerationTask[];
    bgmCount: number;
    sfxCount: number;
    message?: string;
}

export interface UseSunoGenerationOptions {
    episodeId: string;
    onSuccess?: (result: GenerationResult) => void;
    onError?: (error: Error) => void;
}

export interface GenerationOptions {
    generateBGM?: boolean;
    generateSFX?: boolean;
}

/**
 * Helper: Make API request for sound design generation
 */
async function makeGenerationRequest(
    episodeId: string,
    body: { panelId?: string; generateBGM?: boolean; generateSFX?: boolean }
): Promise<GenerationResult> {
    const result = await apiPost<GenerationResult>(
        `/api/episodes/${episodeId}/sound-design/generate`,
        {
            generateBGM: body.generateBGM ?? true,
            generateSFX: body.generateSFX ?? true,
            ...(body.panelId && { panelId: body.panelId }),
        }
    );

    if (!result.success || !result.data) {
        throw new Error(result.error || 'Generation failed');
    }

    return result.data;
}

export function useSunoGeneration({ episodeId, onSuccess, onError }: UseSunoGenerationOptions) {
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleGeneration = useCallback(async (
        body: { panelId?: string; generateBGM?: boolean; generateSFX?: boolean }
    ) => {
        setIsGenerating(true);
        setError(null);

        try {
            const result = await makeGenerationRequest(episodeId, body);
            
            if (onSuccess) {
                onSuccess(result);
            }

            return result;
        } catch (err) {
            const error = err instanceof Error ? err : new Error('Generation failed');
            setError(error.message);
            if (onError) {
                onError(error);
            }
            throw error;
        } finally {
            setIsGenerating(false);
        }
    }, [episodeId, onSuccess, onError]);

    const generateForPanel = useCallback(async (panelId: string, options?: GenerationOptions) => {
        return handleGeneration({ panelId, ...options });
    }, [handleGeneration]);

    const generateForEpisode = useCallback(async (options?: GenerationOptions) => {
        return handleGeneration(options || {});
    }, [handleGeneration]);

    return {
        generateForPanel,
        generateForEpisode,
        isGenerating,
        error,
    };
}

