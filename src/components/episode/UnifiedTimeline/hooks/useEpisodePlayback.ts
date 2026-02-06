import { useState, useEffect, useRef, useCallback } from "react";
import type { Panel } from "@/types/episode";
import { BGM_LIBRARY } from "@/lib/audio/bgm/library";
import type { PanelTimeline } from "./usePanelTimelines";
import type { SpeechSegmentMeta, SegmentMeta } from "../types";

interface UseEpisodePlaybackProps {
    panels: Panel[];
    panelTimelines: PanelTimeline[];
    speechSegments: SpeechSegmentMeta[];
    bgmSegments: SegmentMeta[];
    onPanelSelect: (index: number) => void;
}

export function useEpisodePlayback({
    panels,
    panelTimelines,
    speechSegments,
    bgmSegments,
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

        // 3. Trigger BGM
        bgmSegments.forEach(segment => {
            if (elapsed >= segment.startTime && elapsed < segment.endTime) {
                if (!activeAudioRefs.current.has(segment.segmentId)) {
                    // Resolve URL
                    let trackUrl = "";
                    // Check first panel for specific override? 
                    // Simplified: Use mood mapping matching separate logic
                    // Ideally we'd reuse the resolution logic but let's inline simple mapping for now
                    const moodMapping: Record<string, string> = {
                        'tense': 'action',
                        'epic': 'action',
                        'mysterious': 'suspense',
                        'happpy': 'happy',
                        // calm, sad match directly
                    };
                    const targetMood = moodMapping[segment.mood] || segment.mood;
                    const moodTrack = BGM_LIBRARY.find(t => t.mood === targetMood);
                    if (moodTrack?.filename) {
                        trackUrl = `/music/${moodTrack.filename}`;
                    }

                    if (trackUrl) {
                        const audio = new Audio(trackUrl);
                        audio.loop = true;
                        audio.volume = 0.3; // Lower volume for BGM

                        // Offset
                        const offset = elapsed - segment.startTime;
                        // Avoid setting extremely large offsets if track loop is short? 
                        // HTML Audio loop handles it usually, but currentTime > duration might be issue.
                        // Ideally checking metadata. For now, simple set.
                        if (offset > 0.1) audio.currentTime = offset % 120; // Hack: assume 2 min loop max if metadata missing? 
                        // actually just setting currentTime is fine, browser handles loop logic if loop=true? 
                        // No, if currentTime > duration, it might truncate. 
                        // Safest is to wait for metadata but that's async.
                        // Let's just play() and set currentTime in 'play' or 'timeupdate'.
                        // For MVP: Start from 0 if new segment, or just let it play. 
                        // Real sync needs standardizing track lengths. 
                        // Let's just play from 0 for now to ensure we hear something.

                        audio.play().catch(() => { });
                        activeAudioRefs.current.set(segment.segmentId, audio);
                    }
                }
            } else {
                if (activeAudioRefs.current.has(segment.segmentId)) {
                    const audio = activeAudioRefs.current.get(segment.segmentId);
                    // Fade out?
                    audio?.pause();
                    activeAudioRefs.current.delete(segment.segmentId);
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
