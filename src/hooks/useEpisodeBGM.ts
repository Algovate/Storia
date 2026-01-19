import { useState, useCallback, useEffect, useRef } from "react";
import type { EpisodeBGMConfig } from "@/types/episode";
import { apiGet, apiPost, apiPut } from "@/lib/utils/apiClient";

type BGMStatus = 'idle' | 'loading' | 'generating' | 'ready' | 'error';

interface UseEpisodeBGMOptions {
    episodeId: string;
    pollInterval?: number; // ms, default 3000
}

interface UseEpisodeBGMReturn {
    bgmConfig: EpisodeBGMConfig | null;
    bgmStatus: BGMStatus;
    audioUrl: string | null;
    episodeStyle: string | null;
    error: string | null;
    isGenerating: boolean;

    // Actions
    generateBGM: (mood?: string) => Promise<void>;
    updateConfig: (updates: Partial<EpisodeBGMConfig>) => Promise<void>;
    refreshStatus: () => Promise<void>;
}

const DEFAULT_POLL_INTERVAL = 3000;

export function useEpisodeBGM({
    episodeId,
    pollInterval = DEFAULT_POLL_INTERVAL,
}: UseEpisodeBGMOptions): UseEpisodeBGMReturn {
    const [bgmConfig, setBgmConfig] = useState<EpisodeBGMConfig | null>(null);
    const [bgmStatus, setBgmStatus] = useState<BGMStatus>('idle');
    const [audioUrl, setAudioUrl] = useState<string | null>(null);
    const [episodeStyle, setEpisodeStyle] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const pollTimerRef = useRef<NodeJS.Timeout | null>(null);

    // Fetch current BGM status
    const refreshStatus = useCallback(async () => {
        if (!episodeId) return;

        try {
            const result = await apiGet<{
                bgmConfig?: EpisodeBGMConfig;
                audioUrl?: string;
                episodeStyle?: string;
                generationStatus?: string;
            }>(`/api/episodes/${episodeId}/bgm`);

            if (!result.success || !result.data) {
                throw new Error(result.error || 'Failed to fetch BGM status');
            }

            const data = result.data;
            setBgmConfig(data.bgmConfig || null);
            setAudioUrl(data.audioUrl || null);
            setEpisodeStyle(data.episodeStyle || null);

            // Determine status
            if (data.generationStatus === 'PENDING' || data.generationStatus === 'RUNNING') {
                setBgmStatus('generating');
            } else if (data.audioUrl) {
                setBgmStatus('ready');
            } else if (data.bgmConfig?.enabled) {
                setBgmStatus('idle');
            } else {
                setBgmStatus('idle');
            }

        } catch (err) {
            console.error('[useEpisodeBGM] refreshStatus error:', err);
            setError(err instanceof Error ? err.message : 'Unknown error');
            setBgmStatus('error');
        }
    }, [episodeId]);

    // Initial load
    useEffect(() => {
        setBgmStatus('loading');
        refreshStatus();
    }, [refreshStatus]);

    // Polling for generation status
    useEffect(() => {
        if (bgmStatus === 'generating') {
            pollTimerRef.current = setInterval(refreshStatus, pollInterval);
        } else {
            if (pollTimerRef.current) {
                clearInterval(pollTimerRef.current);
                pollTimerRef.current = null;
            }
        }

        return () => {
            if (pollTimerRef.current) {
                clearInterval(pollTimerRef.current);
            }
        };
    }, [bgmStatus, pollInterval, refreshStatus]);

    // Generate BGM
    const generateBGM = useCallback(async (mood?: string) => {
        if (!episodeId) return;

        setBgmStatus('generating');
        setError(null);

        try {
            const result = await apiPost<{ bgmConfig?: EpisodeBGMConfig }>(
                `/api/episodes/${episodeId}/bgm`,
                { mood: mood || bgmConfig?.mood }
            );

            if (!result.success || !result.data) {
                throw new Error(result.error || 'Generation failed');
            }

            setBgmConfig(result.data.bgmConfig || null);

            // Start polling for status
            setBgmStatus('generating');

        } catch (err) {
            console.error('[useEpisodeBGM] generateBGM error:', err);
            setError(err instanceof Error ? err.message : 'Generation failed');
            setBgmStatus('error');
        }
    }, [episodeId, bgmConfig?.mood]);

    // Update config
    const updateConfig = useCallback(async (updates: Partial<EpisodeBGMConfig>) => {
        if (!episodeId) return;

        try {
            const result = await apiPut<{ bgmConfig?: EpisodeBGMConfig }>(
                `/api/episodes/${episodeId}/bgm`,
                updates
            );

            if (!result.success || !result.data) {
                throw new Error(result.error || 'Failed to update config');
            }

            setBgmConfig(result.data.bgmConfig || null);

        } catch (err) {
            console.error('[useEpisodeBGM] updateConfig error:', err);
            setError(err instanceof Error ? err.message : 'Update failed');
        }
    }, [episodeId]);

    return {
        bgmConfig,
        bgmStatus,
        audioUrl,
        episodeStyle,
        error,
        isGenerating: bgmStatus === 'generating',
        generateBGM,
        updateConfig,
        refreshStatus,
    };
}
