"use client";

import { useState, useCallback } from "react";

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
    const response = await fetch(`/api/episodes/${episodeId}/sound-design/generate`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            generateBGM: body.generateBGM ?? true,
            generateSFX: body.generateSFX ?? true,
            ...(body.panelId && { panelId: body.panelId }),
        }),
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || `HTTP ${response.status}`);
    }

    return await response.json();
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

