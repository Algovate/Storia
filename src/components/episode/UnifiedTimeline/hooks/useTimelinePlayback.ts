import { useState, useRef, useEffect } from "react";
import type { Panel } from "@/types/episode";
import { BGM_LIBRARY } from "@/lib/audio/bgm/library";

export function useTimelinePlayback(panels: Panel[]) {
    const [playingSegmentId, setPlayingSegmentId] = useState<string | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Stop audio on unmount
    useEffect(() => {
        return () => {
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current = null;
            }
        };
    }, []);

    const handleStopPreview = (e?: React.MouseEvent) => {
        e?.stopPropagation();
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current = null;
        }
        setPlayingSegmentId(null);
    };

    const handlePlayPreview = (segment: any, e: React.MouseEvent) => {
        e.stopPropagation();

        // If playing this segment, stop it
        if (playingSegmentId === segment.segmentId) {
            handleStopPreview(e);
            return;
        }

        // Stop current
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current = null;
        }

        // Resolve BGM track
        // 1. Check start panel for explicit BGM
        const startPanel = panels[segment.startIndex];
        let trackUrl = "";

        if (startPanel?.soundDesignSpec) {
            try {
                const spec = typeof startPanel.soundDesignSpec === 'string'
                    ? JSON.parse(startPanel.soundDesignSpec)
                    : startPanel.soundDesignSpec;

                if (spec.bgm?.trackId && spec.bgm.action === 'start') {
                    const track = BGM_LIBRARY.find(t => t.id === spec.bgm.trackId);
                    if (track?.filename) {
                        trackUrl = `/music/${track.filename}`;
                    }
                }
            } catch (e) {
                console.error("Failed to parse sound spec", e);
            }
        }

        // 2. Fallback to mood-based track if no explicit BGM or track not found
        if (!trackUrl) {
            // Map segment mood (soundDesign) to library mood (musicLibrary)
            const moodMapping: Record<string, string> = {
                'tense': 'action',
                'epic': 'action',
                'mysterious': 'suspense',
                'happpy': 'happy', // typos handling just in case
                // calm and sad match directly
            };

            const targetMood = moodMapping[segment.mood] || segment.mood;
            const moodTrack = BGM_LIBRARY.find(t => t.mood === targetMood);

            if (moodTrack?.filename) {
                trackUrl = `/music/${moodTrack.filename}`;
            } else {
                console.log(`[UnifiedTimeline] No track found for mood: ${segment.mood} (mapped to: ${targetMood})`);
            }
        }

        if (trackUrl) {
            const audio = new Audio(trackUrl);
            audio.volume = 0.5; // Preview volume
            audio.loop = true;
            audio.play().catch(e => console.error("Playback failed", e));
            audioRef.current = audio;
            setPlayingSegmentId(segment.segmentId);
        } else {
            console.warn("No BGM track found for preview");
        }
    };

    return {
        playingSegmentId,
        handlePlayPreview,
        handleStopPreview
    };
}
