import { useState, useEffect, useCallback } from "react";
import { apiGet, apiPatch } from "@/lib/utils/apiClient";

export interface AudioSettings {
    audioEnabled: boolean;
    source: "database" | "config";
    updatedAt: string | null;
    updatedBy: string | null;
}

export interface UseAudioSettingsReturn {
    audioEnabled: boolean;
    isLoading: boolean;
    error: string | null;
    source: "database" | "config";
    toggleAudio: () => Promise<void>;
    refresh: () => Promise<void>;
}

/**
 * Custom hook to manage audio settings
 * Fetches audio settings from the API and provides toggle functionality
 */
export function useAudioSettings(): UseAudioSettingsReturn {
    const [audioEnabled, setAudioEnabled] = useState<boolean>(true);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [source, setSource] = useState<"database" | "config">("config");

    const fetchSettings = useCallback(async () => {
        setIsLoading(true);
        setError(null);

        try {
            // Use public endpoint that works for all authenticated users
            // Admin-only write operations use /api/admin/audio-settings
            const result = await apiGet<AudioSettings>("/api/audio-settings");

            if (result.success && result.data) {
                setAudioEnabled(result.data.audioEnabled);
                setSource(result.data.source);
            } else {
                throw new Error(result.error || "Failed to load audio settings");
            }
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : "Unknown error";
            setError(errorMessage);
            console.error("Failed to load audio settings:", err);
            // Default to enabled on error to avoid breaking functionality
            setAudioEnabled(true);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const toggleAudio = useCallback(async () => {
        const newValue = !audioEnabled;
        setError(null);

        try {
            const result = await apiPatch<AudioSettings>("/api/admin/audio-settings", {
                audioEnabled: newValue,
            });

            if (result.success && result.data) {
                setAudioEnabled(result.data.audioEnabled);
                setSource(result.data.source);
            } else {
                throw new Error(result.error || "Failed to update audio settings");
            }
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : "Unknown error";
            setError(errorMessage);
            console.error("Failed to update audio settings:", err);
            // Revert on error by refreshing
            await fetchSettings();
        }
    }, [audioEnabled, fetchSettings]);

    useEffect(() => {
        fetchSettings();
    }, [fetchSettings]);

    return {
        audioEnabled,
        isLoading,
        error,
        source,
        toggleAudio,
        refresh: fetchSettings,
    };
}
