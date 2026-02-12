import { useState, useEffect, useRef, useCallback } from "react";
import type { Panel } from "@/types/episode";

import type { PanelTimeline } from "./usePanelTimelines";
import type { SpeechSegmentMeta } from "../types";

interface UseEpisodePlaybackProps {
    panels: Panel[];
    panelTimelines: PanelTimeline[];
    speechSegments: SpeechSegmentMeta[];

    onPanelSelect: (index: number) => void;
}

export function useEpisodePlayback({
    panels,
    panelTimelines,
    speechSegments,

    onPanelSelect
}: UseEpisodePlaybackProps) {
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [playbackSpeed, setPlaybackSpeed] = useState(1);

    // Refs for animation loop and state
    const requestRef = useRef<number | undefined>(undefined);
    const startTimeRef = useRef<number>(0);
    const lastTimeRef = useRef<number>(0);
    const activeAudioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());
    const playedSegmentIdsThisSession = useRef<Set<string>>(new Set());

    const totalDuration = panelTimelines.length > 0
        ? panelTimelines[panelTimelines.length - 1].end
        : 0;

    // Reset session on play start
    const startPlayback = () => {
        setIsPlaying(true);
        startTimeRef.current = performance.now() - (currentTime * 1000);
        lastTimeRef.current = currentTime;
        playedSegmentIdsThisSession.current.clear();
        requestRef.current = requestAnimationFrame(animate);
    };

    const stopPlayback = () => {
        setIsPlaying(false);
        if (requestRef.current) cancelAnimationFrame(requestRef.current);

        // Stop all active audio
        activeAudioRefs.current.forEach(audio => {
            audio.pause();
            audio.currentTime = 0;
        });
        activeAudioRefs.current.clear();
    };

    const togglePlay = () => {
        if (isPlaying) stopPlayback();
        else startPlayback();
    };

    const seek = (time: number) => {
        const newTime = Math.max(0, Math.min(time, totalDuration));
        setCurrentTime(newTime);

        if (isPlaying) {
            // Adjust start time ref to maintain continuity
            startTimeRef.current = performance.now() - (newTime * 1000);

            // Re-evaluate active audio? 
            // For simplicity, stop all and let the loop pick up new ones
            activeAudioRefs.current.forEach(audio => audio.pause());
            activeAudioRefs.current.clear();
            playedSegmentIdsThisSession.current.clear();
            // Note: In a robust engine, we'd seek active audios too.
        }
    };

    const animate = (timestamp: number) => {
        const elapsed = (timestamp - startTimeRef.current) / 1000;

        if (elapsed >= totalDuration) {
            stopPlayback();
            setCurrentTime(totalDuration);
            return;
        }

        setCurrentTime(elapsed);

        // 1. Sync Panel Selection
        // Find panel at current time
        const currentPanelIndex = panelTimelines.findIndex(p => elapsed >= p.start && elapsed < p.end);
        if (currentPanelIndex !== -1) {
            // Only update if changed (optimization?) - handled by parent usually but good to check
            // onPanelSelect is likely expensive (scrolls view), so maybe throttle or check ref?
            // For now, relies on parent to ignore identical selects or debounce
            // Actually, forcing select on every frame is bad.
            // We won't call onPanelSelect here to avoid blocking UI thread. 
            // Ideally, the consuming component watches `currentTime` vs `panelTimelines` to highlight.
        }

        // 2. Trigger Audio
        speechSegments.forEach(segment => {
            // If segment overlaps current time
            if (elapsed >= segment.startTime && elapsed < segment.endTime) {
                // If not already playing and not already finished this session
                if (!activeAudioRefs.current.has(segment.id) && !playedSegmentIdsThisSession.current.has(segment.id)) {
                    if (segment.audioUrl) {
                        const audio = new Audio(segment.audioUrl);
                        // Calculate offset if we started in middle? 
                        // Simplified: Play from 0 if we just hit start time.
                        // If we seeked into middle, we need to seek audio.
                        const offset = elapsed - segment.startTime;

                        if (offset > 0.1) {
                            audio.currentTime = offset;
                        }

                        audio.play().catch(e => console.warn("Audio play failed", e));
                        audio.onended = () => {
                            activeAudioRefs.current.delete(segment.id);
                        };
                        activeAudioRefs.current.set(segment.id, audio);
                        playedSegmentIdsThisSession.current.add(segment.id);
                    }
                }
            } else {
                // Time passed segment end? Stop it if playing
                if (activeAudioRefs.current.has(segment.id)) {
                    const audio = activeAudioRefs.current.get(segment.id);
                    audio?.pause();
                    activeAudioRefs.current.delete(segment.id);
                }
            }
        });



        requestRef.current = requestAnimationFrame(animate);
    };

    // Cleanup
    useEffect(() => {
        return () => {
            if (requestRef.current) cancelAnimationFrame(requestRef.current);
            activeAudioRefs.current.forEach(a => a.pause());
        };
    }, []);

    return {
        isPlaying,
        currentTime,
        togglePlay,
        seek
    };
}
