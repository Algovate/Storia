/**
 * Custom Hook for BGM Preview
 * 
 * Manages BGM audio preview state and playback logic.
 */

import { useState, useRef, useEffect } from "react";
import { logger } from "@/lib/infra/client-logger";

// Mood to sample audio mapping
const MOOD_SAMPLE_MAP: Record<string, string> = {
    tense: "/music/bgm_sample_tense.mp3",
    sad: "/music/bgm_sample_sad.mp3",
    epic: "/music/bgm_sample_epic.mp3",
    calm: "/music/bgm_sample_calm.mp3",
    mysterious: "/music/bgm_sample_mysterious.mp3",
    happy: "/music/bgm_sample_happy.mp3",
    romantic: "/music/bgm_sample_romantic.mp3",
    action: "/music/bgm_sample_epic.mp3",
    suspense: "/music/bgm_sample_tense.mp3",
};

export interface UseBGMPreviewReturn {
    playingSegmentId: string | null;
    loadingSegmentId: string | null;
    handlePreview: (segmentId: string, url: string, mood?: string) => void;
}

/**
 * Hook to manage BGM preview playback
 * @returns Preview state and handlers
 */
export function useBGMPreview(): UseBGMPreviewReturn {
    const [playingSegmentId, setPlayingSegmentId] = useState<string | null>(null);
    const [loadingSegmentId, setLoadingSegmentId] = useState<string | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current = null;
            }
        };
    }, []);

    const handlePreview = (segmentId: string, url: string, mood?: string) => {
        // Stop if already playing this segment
        if (playingSegmentId === segmentId) {
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current = null;
            }
            setPlayingSegmentId(null);
            return;
        }

        // Stop any currently playing audio
        if (audioRef.current) {
            audioRef.current.pause();
        }

        setLoadingSegmentId(segmentId);

        const audio = new Audio(url);

        audio.oncanplaythrough = () => {
            setLoadingSegmentId(null);
            setPlayingSegmentId(segmentId);
        };

        audio.onended = () => setPlayingSegmentId(null);

        audio.onerror = (e) => {
            logger.warn("[BGM Preview] Failed to load BGM file", { url, error: e });
            setLoadingSegmentId(null);
            setPlayingSegmentId(null);

            // Try mood sample fallback if URL looks like generated BGM
            if (url.includes('/music/bgm_') && mood) {
                logger.info("[BGM Preview] Falling back to mood sample", { mood });
                const fallbackUrl = MOOD_SAMPLE_MAP[mood.toLowerCase()] || MOOD_SAMPLE_MAP.calm;

                const fallbackAudio = new Audio(fallbackUrl);
                fallbackAudio.oncanplaythrough = () => setPlayingSegmentId(segmentId);
                fallbackAudio.onended = () => setPlayingSegmentId(null);
                fallbackAudio.onerror = (fallbackError) => {
                    logger.error("[BGM Preview] Fallback also failed", { fallbackUrl, error: fallbackError });
                    setPlayingSegmentId(null);
                };

                audioRef.current = fallbackAudio;
                fallbackAudio.play().catch((playError) => {
                    logger.error("[BGM Preview] Fallback play failed", { error: playError });
                    setPlayingSegmentId(null);
                });
            }
        };

        audioRef.current = audio;
        audio.play().catch(e => {
            logger.error("[BGM Preview] Play failed", { error: e });
            setLoadingSegmentId(null);
            setPlayingSegmentId(null);
        });
    };

    return {
        playingSegmentId,
        loadingSegmentId,
        handlePreview,
    };
}
