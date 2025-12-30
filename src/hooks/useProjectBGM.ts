import { useState, useCallback, useEffect, useRef } from "react";
import { ProjectBGMConfig } from "@/types/project";

type BGMStatus = 'idle' | 'loading' | 'generating' | 'ready' | 'error';

interface UseProjectBGMOptions {
    projectId: string;
    pollInterval?: number; // ms, default 3000
}

interface UseProjectBGMReturn {
    bgmConfig: ProjectBGMConfig | null;
    bgmStatus: BGMStatus;
    audioUrl: string | null;
    projectStyle: string | null;
    error: string | null;
    isGenerating: boolean;

    // Actions
    generateBGM: (mood?: string) => Promise<void>;
    updateConfig: (updates: Partial<ProjectBGMConfig>) => Promise<void>;
    refreshStatus: () => Promise<void>;
}

const DEFAULT_POLL_INTERVAL = 3000;

export function useProjectBGM({
    projectId,
    pollInterval = DEFAULT_POLL_INTERVAL,
}: UseProjectBGMOptions): UseProjectBGMReturn {
    const [bgmConfig, setBgmConfig] = useState<ProjectBGMConfig | null>(null);
    const [bgmStatus, setBgmStatus] = useState<BGMStatus>('idle');
    const [audioUrl, setAudioUrl] = useState<string | null>(null);
    const [projectStyle, setProjectStyle] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const pollTimerRef = useRef<NodeJS.Timeout | null>(null);

    // Fetch current BGM status
    const refreshStatus = useCallback(async () => {
        if (!projectId) return;

        try {
            const res = await fetch(`/api/projects/${projectId}/bgm`);
            if (!res.ok) throw new Error('Failed to fetch BGM status');

            const data = await res.json();
            setBgmConfig(data.bgmConfig);
            setAudioUrl(data.audioUrl);
            setProjectStyle(data.projectStyle);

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
            console.error('[useProjectBGM] refreshStatus error:', err);
            setError(err instanceof Error ? err.message : 'Unknown error');
            setBgmStatus('error');
        }
    }, [projectId]);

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
        if (!projectId) return;

        setBgmStatus('generating');
        setError(null);

        try {
            const res = await fetch(`/api/projects/${projectId}/bgm`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mood: mood || bgmConfig?.mood }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Generation failed');
            }

            const data = await res.json();
            setBgmConfig(data.bgmConfig);

            // Start polling for status
            setBgmStatus('generating');

        } catch (err) {
            console.error('[useProjectBGM] generateBGM error:', err);
            setError(err instanceof Error ? err.message : 'Generation failed');
            setBgmStatus('error');
        }
    }, [projectId, bgmConfig?.mood]);

    // Update config
    const updateConfig = useCallback(async (updates: Partial<ProjectBGMConfig>) => {
        if (!projectId) return;

        try {
            const res = await fetch(`/api/projects/${projectId}/bgm`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updates),
            });

            if (!res.ok) throw new Error('Failed to update config');

            const data = await res.json();
            setBgmConfig(data.bgmConfig);

        } catch (err) {
            console.error('[useProjectBGM] updateConfig error:', err);
            setError(err instanceof Error ? err.message : 'Update failed');
        }
    }, [projectId]);

    return {
        bgmConfig,
        bgmStatus,
        audioUrl,
        projectStyle,
        error,
        isGenerating: bgmStatus === 'generating',
        generateBGM,
        updateConfig,
        refreshStatus,
    };
}
