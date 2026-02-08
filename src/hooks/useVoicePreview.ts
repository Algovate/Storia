import { useState, useRef, useCallback } from "react";

interface UseVoicePreviewReturn {
    playingId: string | null;
    loadingId: string | null;
    playPreview: (id: string, voiceId: string) => Promise<void>;
    stopPreview: () => void;
    isPlaying: (id: string) => boolean;
    isLoading: (id: string) => boolean;
}

/**
 * Custom hook for managing voice preview playback
 * Handles audio loading, playing, and state management
 */
export function useVoicePreview(): UseVoicePreviewReturn {
    const [playingId, setPlayingId] = useState<string | null>(null);
    const [loadingId, setLoadingId] = useState<string | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    const stopPreview = useCallback(() => {
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current = null;
        }
        setPlayingId(null);
    }, []);

    const playPreview = useCallback(async (id: string, voiceId: string) => {
        // If already playing this one, stop it
        if (playingId === id) {
            stopPreview();
            return;
        }

        // Stop any other playing audio
        stopPreview();

        if (!voiceId) return;

        try {
            setLoadingId(id);

            const response = await fetch("/api/voice/preview", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ voiceId }),
            });

            if (!response.ok) throw new Error("Failed to generate preview");

            const blob = await response.blob();
            const audio = new Audio(URL.createObjectURL(blob));

            audio.onended = () => {
                setPlayingId(null);
                audioRef.current = null;
            };

            audioRef.current = audio;
            await audio.play();
            setPlayingId(id);
        } catch (error) {
            console.error("Preview failed:", error);
        } finally {
            setLoadingId(null);
        }
    }, [playingId, stopPreview]);

    const isPlaying = useCallback((id: string) => playingId === id, [playingId]);
    const isLoading = useCallback((id: string) => loadingId === id, [loadingId]);

    return {
        playingId,
        loadingId,
        playPreview,
        stopPreview,
        isPlaying,
        isLoading,
    };
}
